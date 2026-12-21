let data;
function authenticated(ok) {
  $("#login").hidden = ok;
  $("#logout").hidden = $("#panel").hidden = !ok;
  if (!ok) {
    data = null;
    $("#results").replaceChildren();
    $("#metrics").replaceChildren();
    $("#config").replaceChildren();
    $("#login").reset();
  }
}
function failure(e) {
  if (e.status === 401) authenticated(false);
  $("#error").textContent = e.status
    ? e.message
    : "Não foi possível atualizar. Tente novamente.";
}
async function update() {
  data = await api("admin");
  authenticated(true);
  $("#error").textContent = "";
  const today = data.bookings.filter((b) => b.date === data.today);
  $("#metrics").innerHTML = [
    [
      "Retiradas pendentes hoje",
      today.filter((b) => b.status === "Reservada").length,
    ],
    [
      "Bicicletas em uso",
      data.bookings.filter((b) => b.status === "Em uso").length,
    ],
    [
      "Pago nas locações de hoje",
      money(today.reduce((sum, r) => sum + (r.paid ? r.total : 0), 0)),
    ],
  ]
    .map(([title, num]) => "<article>" + title + "<b>" + num + "</b></article>")
    .join("");
  render();
  config();
}
$("#login").onsubmit = (e) => {
  e.preventDefault();
  submit(e.target, async () => {
    await api("login", { password: $("#login input").value });
    $("#login").reset();
    await update();
  });
};
$("#logout").onclick = async () => {
  try {
    await api("admin/logout", {});
    authenticated(false);
  } catch (e) {
    failure(e);
  }
};
$("#refresh").onclick = () => update().catch(failure);
function tab(settings) {
  $("#list").hidden = settings;
  $("#config").hidden = !settings;
  $("#settings").classList.toggle("selected", settings);
  $("#reservations").classList.toggle("selected", !settings);
}
$("#settings").onclick = () => tab(true);
$("#reservations").onclick = () => tab(false);
function render() {
  const status = $("#filterStatus").value,
    date = $("#filterDate").value,
    query = $("#search").value.trim().toLowerCase();
  const matches = data.bookings.filter(
    (b) =>
      (!status || b.status === status) &&
      (!date || b.date === date) &&
      [b.name, b.phone, b.code].some((v) => v.toLowerCase().includes(query)),
  );
  $("#results").innerHTML = matches.length
    ? ""
    : "<p>Nenhuma reserva encontrada.</p>";
  for (const r of matches) {
    const el = document.createElement("article");
    el.className = "booking";
    el.innerHTML =
      "<div><b>" +
      esc(r.name) +
      '</b><a href="tel:+55' +
      r.phone +
      '">' +
      r.phone +
      "</a><small>" +
      r.code +
      "</small></div><div><b>" +
      period(r) +
      "</b>" +
      esc(r.model) +
      " · " +
      money(r.total) +
      "<small>" +
      esc(r.address) +
      "</small></div><div><b>" +
      r.status +
      "</b>" +
      (r.paid ? "Pago" : "Não pago") +
      '</div><div class="actions"></div>';
    function action(label, payload) {
      const button = document.createElement("button");
      button.textContent = label;
      button.onclick = async () => {
        if (!confirm(label + " — " + r.name + "?")) return;
        try {
          await api("admin/status", { code: r.code, ...payload });
          await update();
        } catch (e) {
          failure(e);
        }
      };
      el.lastChild.append(button);
    }
    if (r.paid || r.status !== "Cancelada")
      action(r.paid ? "Desmarcar pagamento" : "Registrar pagamento", {
        paid: !r.paid,
      });
    if (r.status === "Reservada") {
      action("Retirar", { status: "Em uso" });
      action("Cancelar", { status: "Cancelada" });
    }
    if (r.status === "Em uso") action("Devolver", { status: "Devolvida" });
    $("#results").append(el);
  }
}
$(".filters").oninput = render;
$("#clear").onclick = () => {
  for (const id of ["search", "filterDate", "filterStatus"])
    $("#" + id).value = "";
  render();
};
function config() {
  const { address, opens, closes } = data.shop;
  function number(title, key, value, min = 0, max = 9999) {
    return (
      "<label>" +
      title +
      '<input name="' +
      key +
      '" type="number" required min="' +
      min +
      '" max="' +
      max +
      '" value="' +
      value +
      '"></label>'
    );
  }
  $("#config").innerHTML =
    '<h2>Frota e loja</h2><p>Valores em reais inteiros. Use estoque zero para pausar novas reservas. As alterações preservam as reservas existentes.</p><label>Endereço de retirada<input required name="address" minlength="5" maxlength="160" value="' +
    esc(address) +
    '"></label><fieldset>' +
    number("Abertura", "opens", opens, 0, 22) +
    number("Fechamento", "closes", closes, 1, 23) +
    "</fieldset>" +
    data.bikes
      .map(
        (b) =>
          `<fieldset class="editor"><legend>Bike 0${b.id + 1}</legend><img alt="" src="/foto/${b.id}?t=${Date.now()}"><label class="wide">Foto do catálogo<input type="file" accept="image/jpeg,image/png,image/webp" name="image${b.id}"></label><label class="full">Modelo<input required minlength="2" maxlength="40" name="name${b.id}" value="${esc(b.name)}"></label><label class="full">Descrição<textarea rows="2" maxlength="180" name="description${b.id}">${esc(b.description)}</textarea></label>` +
          number("Estoque", "qty" + b.id, b.qty, 0, 999) +
          number("Hora", "hour" + b.id, b.hour, 1) +
          number("Diária", "day" + b.id, b.day, 1) +
          "</fieldset>",
      )
      .join("") +
    '<button class="btn">Salvar alterações</button><p id="notice" role="status"></p>';
}
async function compress(file) {
  if (!file?.size) return;
  if (file.size > 12000000)
    throw Object.assign(Error("Escolha uma imagem com até 12 MB."), {
      status: 400,
    });
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1000 / bitmap.width, 800 / bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const result = canvas.toDataURL("image/webp", 0.84);
  if (!result.startsWith("data:image/webp") || result.length > 699999)
    throw Object.assign(
      Error("Escolha uma imagem menor ou use um navegador com suporte a WebP."),
      { status: 400 },
    );
  return result.split(",")[1];
}
$("#config").onsubmit = (e) => {
  e.preventDefault();
  const form = new FormData(e.target);
  submit(e.target, async () => {
    const bikes = await Promise.all(
      data.bikes.map(async ({ id }) => ({
        name: form.get("name" + id),
        description: form.get("description" + id),
        image: await compress(form.get("image" + id)),
        qty: +form.get("qty" + id),
        hour: +form.get("hour" + id),
        day: +form.get("day" + id),
      })),
    );
    try {
      await api("admin/config", {
        address: form.get("address"),
        opens: +form.get("opens"),
        closes: +form.get("closes"),
        bikes,
      });
      await update();
      $("#notice").textContent = "Alterações salvas.";
    } catch (e) {
      failure(e);
      window.scrollTo(0, 0);
    }
  });
};
update().catch((e) => {
  if (e.status === 401) authenticated(false);
  else failure(e);
});
