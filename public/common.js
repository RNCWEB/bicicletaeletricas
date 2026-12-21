const $ = (selector) => document.querySelector(selector);
const money = (value) => "R$ " + value;
const esc = (value) =>
  String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
const br = (date) => date.split("-").reverse().join("/");
const period = (r) => br(r.date) + " · " + r.start + "h às " + r.end + "h";
async function api(url, body) {
  const res = await fetch(
    "/api/" + url,
    body
      ? {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body),
        }
      : {},
  );
  const result = await res.json();
  if (!res.ok)
    throw Object.assign(Error(result.error || "Tente novamente."), {
      status: res.status,
    });
  return result;
}
async function submit(form, fn, alert = $("#error")) {
  const button = form.querySelector("button[type=submit],button:not([type])");
  button.disabled = true;
  alert.textContent = "";
  try {
    await fn();
  } catch (e) {
    alert.textContent = e.status
      ? e.message
      : "Falha de conexão. Tente novamente.";
  } finally {
    button.disabled = false;
  }
}
