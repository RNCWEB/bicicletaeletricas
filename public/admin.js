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
  $("#passwordForm").hidden = true;
  $("#security").classList.remove("selected");
  $("#settings").classList.toggle("selected", settings);
  $("#reservations").classList.toggle("selected", !settings);
}
$("#settings").onclick = () => tab(true);
$("#security").onclick = () => { $("#list").hidden = true; $("#config").hidden = true; $("#passwordForm").hidden = false; $("#security").classList.add("selected"); $("#settings").classList.remove("selected"); $("#reservations").classList.remove("selected"); };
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
    '<button type="button" id="addBike" class="btn">Cadastrar bike</button><div id="newBike"></div>' +
    data.bikes.map(editor).join("") +
    '<button class="btn">Salvar alterações</button><p id="notice" role="status"></p>';
  function editor(b) {
    return (
      `<fieldset class="editor"><legend>${b.name ? "Bike " + (b.id + 1) : "Nova bike"}</legend><img alt="" ${b.name ? 'src="/foto/' + b.id + "?t=" + Date.now() + '"' : "hidden"}><div class="wide photos"><label>Tirar foto<input type="file" accept="image/*" capture="environment"></label><label>Galeria<input type="file" accept="image/*"></label></div><label class="full">Modelo<input required minlength="2" maxlength="40" name="name${b.id}" value="${esc(b.name)}"></label><label class="full">Descrição<textarea rows="2" maxlength="180" name="description${b.id}">${esc(b.description)}</textarea></label>` +
      number("Estoque", "qty" + b.id, b.qty, 0, 999) +
      number("Hora", "hour" + b.id, b.hour, 1) +
      number("Diária", "day" + b.id, b.day, 1) +
      "</fieldset>"
    );
  }
  $("#addBike").onclick = () => {
    const id = data.bikes.length;
    $("#newBike").innerHTML =
      editor({ id, name: "", description: "", qty: 1, hour: 30, day: 140 }) +
      '<button type="button" class="link">Cancelar cadastro</button>';
    $("#addBike").hidden = true;
    $("#newBike .link").onclick = () => {
      $("#newBike").replaceChildren();
      $("#addBike").hidden = false;
    };
    $("#newBike").scrollIntoView({ block: "center" });
  };
}
$("#config").onchange = async (e) => {
  if (e.target.type !== "file" || !e.target.files.length) return;
  const editor = e.target.closest(".editor"),
    img = editor.querySelector("img");
  const save = $("#config button:not([type])");
  save.disabled = true;
  try {
    const url = await compress(e.target.files[0]);
    editor.dataset.photo = url.split(",")[1];
    img.src = url;
    img.hidden = false;
    $("#error").textContent = "";
  } catch (err) {
    window.alert(
      err.status ? err.message : "Foto inválida. Escolha outra imagem.",
    );
  } finally {
    save.disabled = false;
    e.target.value = "";
  }
};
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
  let result = canvas.toDataURL("image/webp", 0.84);
  if (!result.startsWith("data:image/webp"))
    result = canvas.toDataURL("image/jpeg", 0.8);
  if (result.length > 699999)
    throw Object.assign(
      Error("Escolha uma imagem menor ou use um navegador com suporte a WebP."),
      { status: 400 },
    );
  return result;
}
$("#config").onsubmit = (e) => {
  e.preventDefault();
  const form = new FormData(e.target);
  submit(e.target, async () => {
    const bikes = await Promise.all(
      [
        ...data.bikes,
        ...($("#newBike .editor") ? [{ id: data.bikes.length }] : []),
      ].map(async ({ id }) => ({
        id: id === data.bikes.length ? null : id,
        name: form.get("name" + id),
        description: form.get("description" + id),
        image: $("#config [name=name" + id + "]").closest(".editor").dataset
          .photo,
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
      $("#notice").scrollIntoView({ block: "nearest" });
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

$("#passwordForm").onsubmit = (event) => {event.preventDefault();const form=event.target;const values=Object.fromEntries(new FormData(form));const pass=values.newPassword;const count=re=>(pass.match(re)||[]).length;const valid=pass.length>=12&&pass.length<=128&&count(/[A-Z]/g)>=2&&count(/[a-z]/g)>=2&&count(/[0-9]/g)>=2&&count(/[^A-Za-z0-9\\s]/g)>=2;if(!valid){$("#passwordNotice").textContent="A nova senha não atende aos requisitos de segurança.";return}if(pass!==values.confirmPassword){$("#passwordNotice").textContent="A confirmação da senha não corresponde.";return}submit(form,async()=>{try{const result=await api("admin/password",values);authenticated(false);$("#error").textContent=result.message||"Senha alterada. Entre novamente."}catch(error){$("#passwordNotice").textContent=error.message||"Não foi possível alterar a senha.";}})};
