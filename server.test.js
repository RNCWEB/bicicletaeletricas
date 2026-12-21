const { test, after } = require("node:test");
const assert = require("node:assert/strict");
process.env.DB_PATH = ":memory:";
process.env.ADMIN_PASSWORD = "test-only-" + require("node:crypto").randomUUID();
const server = require("./server").listen(0, "127.0.0.1");
after(() => server.close());
let cookie = "";
async function call(path, data, status = 200) {
  const r = await fetch(
    "http://127.0.0.1:" + server.address().port + "/api/" + path,
    {
      headers: { "content-type": "application/json", cookie },
      method: data ? "POST" : "GET",
      body: data ? JSON.stringify(data) : undefined,
    },
  );
  if (r.headers.has("set-cookie"))
    cookie = r.headers.get("set-cookie").split(";")[0];
  const result = await r.json();
  if (status) assert.equal(r.status, status, JSON.stringify(result));
  return result;
}
test("autenticação e disponibilidade com reservas simultâneas", async () => {
  await call("admin", null, 401);
  await call("login", { password: "incorreta" }, 401);
  await call("login", { password: process.env.ADMIN_PASSWORD });
  const { bikes, shop, last: date } = await call("shop");
  bikes[0].qty = 1;
  await call("admin/config", { bikes, ...shop });
  const s = { bike: 0, duration: 2, date };
  const slots = await call("slots", s);
  const b = {
    ...s,
    ...slots[1],
    model: bikes[0].name,
    name: "Cliente Exemplo",
    phone: "28999999999",
  };
  await call("book", { ...b, total: 1 }, 409);
  await call("book", { ...b, date: "2020-01-01" }, 400);
  const results = await Promise.all([call("book", b, 0), call("book", b, 0)]);
  assert.equal(results.filter((r) => r.code).length, 1);
  const { code } = results.find((r) => r.code);
  assert.equal((await call("slots", s))[0].start, b.end);
  assert.equal((await call("slots", { ...s, duration: 0 }))[0].start, b.end);
  await call("reservation", { code, phone: "28999999990" }, 404);
  await call("reservation", { code, phone: b.phone, cancel: true });
  assert.deepEqual(await call("slots", s), slots);
  const next = await call("book", b);
  await call("admin/status", { code: next.code, paid: true });
  await call(
    "reservation",
    { code: next.code, phone: b.phone, cancel: true },
    400,
  );
  await call("admin/status", { code: next.code, status: "Em uso" });
  await call("admin/status", { code: next.code, status: "Devolvida" });
  const admin = await call("admin");
  assert.equal(admin.bookings.find((r) => r.code === next.code).paid, 1);
  bikes[0].name = "Nova bike";
  bikes[0].description = "Modelo atualizado";
  await call("admin/config", { bikes, ...shop });
  assert.equal(
    (await call("reservation", { phone: b.phone, code })).model,
    "V8 Pro",
  );
  await call("book", b, 409);
  await call("admin/logout", {});
  await call("admin", null, 401);
});

test("reabre o banco após a migração da frota", () => {
  const { execFileSync } = require("node:child_process");
  const fs = require("node:fs");
  const dir = fs.mkdtempSync("data/restart-");
  try {
    const env = { ...process.env, DB_PATH: dir + "/db.sqlite" };
    for (let i = 0; i < 2; i++)
      execFileSync(process.execPath, ["-e", "require('./server')"], { env });
  } finally {
    fs.rmSync(dir, { recursive: true });
  }
});
