const express = require("express"),
  helmet = require("helmet"),
  { rateLimit } = require("express-rate-limit");
const { DatabaseSync } = require("node:sqlite");
const { randomBytes, timingSafeEqual, createHash } = require("node:crypto");
const { mkdirSync } = require("node:fs");
const app = express();
const prod = process.env.NODE_ENV === "production",
  password = process.env.ADMIN_PASSWORD;
if (!password || password.length < 12)
  throw Error("Defina ADMIN_PASSWORD com pelo menos 12 caracteres.");
mkdirSync("data", { recursive: true });
const db = new DatabaseSync(process.env.DB_PATH || "data/orla.sqlite");
db.exec(`PRAGMA journal_mode=WAL;
CREATE TABLE IF NOT EXISTS bikes(id INTEGER PRIMARY KEY,name TEXT,qty INTEGER,hour INTEGER,day INTEGER);
CREATE TABLE IF NOT EXISTS shop(id INTEGER PRIMARY KEY, address TEXT, opens INTEGER, closes INTEGER);
CREATE TABLE IF NOT EXISTS bookings(code TEXT PRIMARY KEY, bike INTEGER, date TEXT, start INTEGER, end INTEGER, total INTEGER, name TEXT, phone TEXT, address TEXT, status TEXT DEFAULT 'Reservada', paid INTEGER DEFAULT 0);
CREATE INDEX IF NOT EXISTS availability ON bookings(bike,date,status);
INSERT OR IGNORE INTO bikes(id,name,qty,hour,day) VALUES (0,'Orla Urbana',4,30,140),(1,'Orla Areia',3,40,180),(2,'Orla Trail',2,45,200),(3,'Orla Coral',3,30,140);
INSERT OR IGNORE INTO shop VALUES(1,'Quiosque Orla, Av. Beira Mar, Piúma – ES',8,18);`);
const all = (q, ...args) => db.prepare(q).all(...args),
  one = (q, ...args) => db.prepare(q).get(...args),
  run = (q, ...args) => db.prepare(q).run(...args);
// Snapshot the model on each booking before migrating the sample fleet.
if (
  !all("PRAGMA table_info(bookings)").some((column) => column.name === "model")
) {
  transaction(() => {
    db.exec(`ALTER TABLE bookings ADD COLUMN model TEXT;
 UPDATE bookings SET model=(SELECT name FROM bikes WHERE id=bookings.bike);
 ALTER TABLE bikes ADD COLUMN description TEXT;
 CREATE TABLE photos (bike INTEGER PRIMARY KEY, content BLOB);`);
    const lineup = [
      [
        "Orla Urbana",
        "V8 Pro",
        "Visual retrô, banco alongado e pneus largos para curtir o calçadão.",
      ],
      [
        "Orla Areia",
        "V8",
        "Quadro claro e banco caramelo para um passeio sem pressa.",
      ],
      [
        "Orla Trail",
        "V8 Max",
        "Bateria dupla para quem quer esticar o passeio pela costa.",
      ],
      [
        "Orla Coral",
        "H9",
        "Suspensão traseira e acabamento laranja para explorar a cidade.",
      ],
    ];
    lineup.forEach(([old, name, description], id) =>
      run(
        "UPDATE bikes SET name=?,description=? WHERE id=? AND name=?",
        name,
        description,
        id,
        old,
      ),
    );
  });
}
function check(ok, message = "Dados inválidos.", status = 400) {
  if (!ok) throw Object.assign(Error(message), { status });
}
function transaction(fn) {
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = fn();
    db.exec("COMMIT");
    return result;
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}
const shop = () => one("SELECT * FROM shop"),
  bikes = () => all("SELECT * FROM bikes ORDER BY id");
const iso = (t) => new Date(t - 10800000).toISOString().slice(0, 10);
const dates = () => ({
  today: iso(Date.now()),
  last: iso(Date.now() + 90 * 86400000),
});
const at = (date, h) => Date.parse(date + "T00:00:00-03:00") + 3600000 * h;
const integer = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;
function slots({ bike, date, duration }) {
  const { today, last } = dates();
  check(
    typeof date === "string" &&
      /^\d{4}-\d\d-\d\d$/.test(date) &&
      date >= today &&
      date <= last &&
      Number.isFinite(at(date, 0)) &&
      iso(at(date, 0)) === date,
    "Selecione uma data válida nos próximos 90 dias.",
  );
  check(
    integer(bike, 0, bikes().length - 1) && [1, 2, 3, 4, 0].includes(duration),
  );
  const { opens, closes, address } = shop(),
    { qty, hour, day } = bikes().find((b) => b.id === bike);
  const busy = all(
    "SELECT start,end FROM bookings WHERE bike=? AND date=? AND status IN ('Reservada','Em uso')",
    bike,
    date,
  );
  const options = [];
  for (let start = opens; start < closes; start++) {
    const end = duration ? start + duration : closes;
    if (end > closes || at(date, start) <= Date.now()) continue;
    let free = qty;
    for (let h = start; h < end; h++)
      free = Math.min(
        free,
        qty - busy.filter((r) => r.start <= h && h < r.end).length,
      );
    if (free > 0)
      options.push({
        start,
        end,
        total: duration ? hour * duration : day,
        address,
      });
  }
  return options;
}
app.use(
  helmet({
    strictTransportSecurity: prod,
    contentSecurityPolicy: {
      directives: { upgradeInsecureRequests: prod ? [] : null },
    },
  }),
);
if (process.env.PROXY_HOPS)
  app.set("trust proxy", Number(process.env.PROXY_HOPS));
app.get("/display.woff2", (req, res) =>
  res.sendFile(
    __dirname +
      "/node_modules/@fontsource/anton/files/anton-latin-400-normal.woff2",
    { maxAge: "7d" },
  ),
);
app.get("/foto/:id", (req, res) => {
  const id = Number(req.params.id);
  check(integer(id, 0, bikes().length - 1));
  const photo = one("SELECT content FROM photos WHERE bike=?", id);
  res.set("Cache-Control", "no-cache");
  if (photo)
    return res
      .type(photo.content[0] === 255 ? "jpeg" : "webp")
      .send(Buffer.from(photo.content));
  res.sendFile(__dirname + "/public/model" + id + ".webp");
});
app.get("/font.woff2", (req, res) =>
  res.sendFile(
    __dirname +
      "/node_modules/@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2",
    { maxAge: "7d" },
  ),
);
app.get("/admin", (req, res) => res.sendFile(__dirname + "/public/admin.html"));
app.use(
  express.static("public", {
    setHeaders(res, file) {
      if (file.endsWith(".webp"))
        res.set("Cache-Control", "public,max-age=86400");
    },
  }),
);
const parseSmall = express.json({ limit: "4kb" });
const limit = (max) =>
  rateLimit({
    windowMs: 600000,
    limit: max,
    message: { error: "Muitas tentativas. Aguarde 10 minutos." },
  });
app.use(
  "/api",
  limit(500),
  (req, res, next) =>
    req.path === "/admin/config" ? next() : parseSmall(req, res, next),
  (req, res, next) => {
    res.set("Cache-Control", "no-store");
    if (req.method !== "GET")
      check(
        req.is("application/json") &&
          (req.path === "/admin/config" ||
            (req.body && typeof req.body === "object")) &&
          req.get("sec-fetch-site") !== "cross-site",
      );
    next();
  },
);
app.get("/api/shop", (req, res) =>
  res.json({ shop: shop(), bikes: bikes(), ...dates() }),
);
app.post("/api/slots", (req, res) => res.json(slots(req.body)));
app.post("/api/book", limit(20), (req, res) => {
  const { bike, date, start, total, name, phone, address, end } = req.body;
  check(
    typeof name === "string" &&
      name.trim().length >= 3 &&
      name.length <= 90 &&
      typeof phone === "string" &&
      /^[1-9]\d{9,10}$/.test(phone),
    "Confira seu nome e telefone com DDD.",
  );
  res.json(
    transaction(() => {
      const slot = slots(req.body).find((s) => s.start === start);
      check(
        slot &&
          req.body.model === bikes()[bike].name &&
          slot.total === total &&
          slot.address === address &&
          slot.end === end,
        "A disponibilidade, a bike ou o valor mudou. Atualize a página e consulte novamente.",
        409,
      );
      const code = randomBytes(16).toString("hex").toUpperCase();
      run(
        "INSERT INTO bookings(code,bike,date,start,end,total,name,phone,address,model) VALUES(?,?,?,?,?,?,?,?,?,(SELECT name FROM bikes WHERE id=?))",
        code,
        bike,
        date,
        start,
        end,
        total,
        name.trim(),
        phone,
        address,
        bike,
      );
      return one("SELECT * FROM bookings WHERE code=?", code);
    }),
  );
});
app.post("/api/reservation", limit(40), (req, res) => {
  const { code, phone, cancel } = req.body;
  check(typeof code === "string" && typeof phone === "string");
  const r = one("SELECT * FROM bookings WHERE code=? AND phone=?", code, phone);
  check(r, "Reserva não encontrada. Confira código e telefone.", 404);
  if (cancel) {
    check(
      r.status === "Reservada" && at(r.date, r.start) > Date.now() && !r.paid,
      "Para cancelar, fale com a equipe da Orla.",
    );
    run("UPDATE bookings SET status='Cancelada' WHERE code=?", code);
    r.status = "Cancelada";
  }
  res.json(r);
});
const sessions = new Map(),
  hash = (s) => createHash("sha256").update(s).digest();
app.post("/api/login", limit(12), (req, res) => {
  check(
    typeof req.body.password === "string" &&
      timingSafeEqual(hash(password), hash(req.body.password)),
    "Senha incorreta.",
    401,
  );
  const token = randomBytes(32).toString("hex");
  for (const [k, v] of sessions) if (v < Date.now()) sessions.delete(k);
  sessions.set(token, Date.now() + 8 * 3600000);
  res
    .cookie("orla", token, {
      httpOnly: true,
      sameSite: "strict",
      secure: prod,
      maxAge: 8 * 3600000,
    })
    .json({});
});
app.use("/api/admin", (req, res, next) => {
  req.token = req.headers.cookie?.match(/(?:^|; *)orla=([a-f0-9]{64})/i)?.[1];
  check(sessions.get(req.token) > Date.now(), "Entre novamente.", 401);
  next();
});
app.post("/api/admin/logout", (req, res) => {
  sessions.delete(req.token);
  res.clearCookie("orla").json({});
});
app.get("/api/admin", (req, res) =>
  res.json({
    shop: shop(),
    bikes: bikes(),
    today: dates().today,
    bookings: all("SELECT * FROM bookings ORDER BY date DESC,start,code"),
  }),
);
app.post("/api/admin/config", express.json({ limit: "3mb" }), (req, res) => {
  const { opens, closes, address, bikes } = req.body || {};
  check(
    integer(opens, 0, 22) &&
      integer(closes, opens + 1, 23) &&
      typeof address === "string" &&
      address.trim().length >= 5 &&
      address.length <= 160 &&
      Array.isArray(bikes) &&
      bikes.length > 0,
  );
  transaction(() => {
    run(
      "UPDATE shop SET address=?,opens=?,closes=?",
      address.trim(),
      opens,
      closes,
    );
    const count = one("SELECT COUNT(*) AS n FROM bikes").n;
    check(
      bikes.length === count || bikes.length === count + 1,
      "Atualize a frota antes de salvar.",
    );
    bikes.forEach(
      ({ id: original, qty, hour, day, name, description, image }, id) => {
        check(
          typeof name === "string" &&
            name.trim().length >= 2 &&
            name.length <= 40 &&
            typeof description === "string" &&
            description.length <= 180,
          "Revise o nome e a descrição das bikes.",
        );
        if (id === count) {
          check(
            original === null && image,
            "Escolha uma foto para a nova bike.",
          );
          run("INSERT INTO bikes(id) VALUES(?)", id);
        } else check(original === id, "Frota alterada. Atualize o painel.");
        if (image) {
          check(typeof image === "string" && image.length < 700000);
          const content = Buffer.from(image, "base64");
          check(
            content.subarray(0, 3).toString("hex") === "ffd8ff" ||
              (content.toString("ascii", 0, 4) === "RIFF" &&
                content.toString("ascii", 8, 12) === "WEBP"),
            "Imagem inválida.",
          );
          run("INSERT OR REPLACE INTO photos VALUES(?,?)", id, content);
        }
        run(
          "UPDATE bikes SET name=?,description=? WHERE id=?",
          name.trim(),
          description.trim(),
          id,
        );

        check(
          integer(qty, 0, 999) &&
            integer(hour, 1, 9999) &&
            integer(day, 1, 9999),
        );
        run(
          "UPDATE bikes SET qty=?,hour=?,day=? WHERE id=?",
          qty,
          hour,
          day,
          id,
        );
      },
    );
  });
  res.json({});
});
app.post("/api/admin/status", (req, res) => {
  const { code, status, paid } = req.body;
  check(typeof code === "string");
  const r = one("SELECT * FROM bookings WHERE code=?", code);
  check(r, "Reserva não encontrada.");
  if (typeof paid === "boolean")
    run("UPDATE bookings SET paid=? WHERE code=?", Number(paid), code);
  else {
    check(
      { Reservada: ["Em uso", "Cancelada"], "Em uso": ["Devolvida"] }[
        r.status
      ]?.includes(status),
      "Transição inválida.",
    );
    run("UPDATE bookings SET status=? WHERE code=?", status, code);
  }
  res.json({});
});
app.use((err, req, res, next) => {
  if (!err.status) console.error(err);
  res.status(err.status || 500).json({
    error:
      err.status && !err.type
        ? err.message
        : "Não foi possível concluir. Tente novamente.",
  });
});
module.exports = app;
if (require.main === module) app.listen(process.env.PORT || 3000, "0.0.0.0");
