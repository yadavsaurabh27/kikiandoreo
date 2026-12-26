import { Hono } from "npm:hono";
import { cors } from "npm:hono/cors";
import { logger } from "npm:hono/logger";
import { createClient } from "jsr:@supabase/supabase-js@2.49.8";

const database = () => createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

const kv = {
  async set(key: string, value: unknown) {
    const { error } = await database().from("kv_store_5ead9355").upsert({ key, value });
    if (error) throw new Error(error.message);
  },
  async get(key: string) {
    const { data, error } = await database().from("kv_store_5ead9355").select("value").eq("key", key).maybeSingle();
    if (error) throw new Error(error.message);
    return data?.value;
  },
  async del(key: string) {
    const { error } = await database().from("kv_store_5ead9355").delete().eq("key", key);
    if (error) throw new Error(error.message);
  },
  async getByPrefix(prefix: string) {
    const { data, error } = await database().from("kv_store_5ead9355").select("value").like("key", `${prefix}%`);
    if (error) throw new Error(error.message);
    return data?.map((row) => row.value) ?? [];
  },
};

const app = new Hono();
const prefix = "/make-server-5ead9355";

app.use("*", logger(console.log));
app.use(
  "/*",
  cors({
    origin: "*",
    allowHeaders: ["Content-Type", "Authorization", "X-Admin-Token"],
    allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    exposeHeaders: ["Content-Length"],
    maxAge: 600,
  }),
);

const fail = (c: any, message: string, status = 400) =>
  c.json({ error: message }, status);

const readJson = async (c: any) => {
  try {
    return await c.req.json();
  } catch {
    return null;
  }
};

const saveSubmission = async (
  kind: "message" | "check-in" | "invite",
  payload: unknown,
) => {
  const createdAt = new Date().toISOString();
  const id = crypto.randomUUID();
  await kv.set(`${kind}:${createdAt}:${id}`, {
    id,
    kind,
    payload,
    createdAt,
  });
  return id;
};

const requireAdmin = async (c: any) => {
  const token = c.req.header("X-Admin-Token");
  if (!token) return false;
  const session = await kv.get(`admin-session:${token}`);
  if (!session || session.expiresAt <= Date.now()) {
    if (session) await kv.del(`admin-session:${token}`);
    return false;
  }
  return true;
};

app.get(`${prefix}/health`, (c) => c.json({ status: "ok" }));
app.get(`${prefix}`, (c) =>
  c.json({ status: "ok", service: "relationship-server", version: 2 })
);

app.post(`${prefix}/messages`, async (c) => {
  try {
    const body = await readJson(c);
    const text = body?.text;
    if (typeof text !== "string" || !text.trim() || text.length > 3000) {
      return fail(c, "Message must be between 1 and 3000 characters.");
    }
    return c.json({ ok: true, id: await saveSubmission("message", { text: text.trim() }) });
  } catch (error) {
    console.log(`Message submission error: ${error}`);
    return fail(c, "Unable to save the message.", 500);
  }
});

app.post(`${prefix}/check-ins`, async (c) => {
  try {
    const body = await readJson(c);
    const { mood, good, hard } = body || {};
    if (!Number.isInteger(mood) || mood < 1 || mood > 5) {
      return fail(c, "Mood must be a whole number from 1 to 5.");
    }
    if (
      typeof good !== "string" ||
      typeof hard !== "string" ||
      good.length > 2000 ||
      hard.length > 2000
    ) {
      return fail(c, "Check-in responses must each be under 2000 characters.");
    }
    const id = await saveSubmission("check-in", {
      mood,
      good: good.trim(),
      hard: hard.trim(),
    });
    return c.json({ ok: true, id });
  } catch (error) {
    console.log(`Check-in submission error: ${error}`);
    return fail(c, "Unable to save the check-in.", 500);
  }
});

app.post(`${prefix}/invites`, async (c) => {
  try {
    const body = await readJson(c);
    const reply = body?.reply;
    const allowed = ["I’d like that", "Maybe—let’s talk first", "Not now"];
    if (!allowed.includes(reply)) return fail(c, "Please choose an available reply.");
    return c.json({ ok: true, id: await saveSubmission("invite", { reply }) });
  } catch (error) {
    console.log(`Invitation response error: ${error}`);
    return fail(c, "Unable to save the response.", 500);
  }
});

app.get(`${prefix}/invitation`, async (c) => {
  try {
    return c.json({ invite: (await kv.get("current-invitation")) || null });
  } catch (error) {
    console.log(`Invitation read error: ${error}`);
    return fail(c, "Unable to load the invitation.", 500);
  }
});

app.post(`${prefix}/admin/login`, async (c) => {
  try {
    const configuredPassword = Deno.env.get("ADMIN_PASSWORD");
    if (!configuredPassword) return fail(c, "Admin password is not configured.", 503);
    const body = await readJson(c);
    if (typeof body?.password !== "string" || body.password !== configuredPassword) {
      return fail(c, "Incorrect password.", 401);
    }
    const token = `${crypto.randomUUID()}${crypto.randomUUID()}`;
    await kv.set(`admin-session:${token}`, {
      expiresAt: Date.now() + 1000 * 60 * 60 * 12,
    });
    return c.json({ token });
  } catch (error) {
    console.log(`Admin login error: ${error}`);
    return fail(c, "Unable to sign in.", 500);
  }
});

app.post(`${prefix}/admin/logout`, async (c) => {
  const token = c.req.header("X-Admin-Token");
  if (token) await kv.del(`admin-session:${token}`);
  return c.json({ ok: true });
});

app.get(`${prefix}/admin/overview`, async (c) => {
  try {
    if (!(await requireAdmin(c))) return fail(c, "Your session has expired.", 401);
    const [messages, checkIns, responses, invite] = await Promise.all([
      kv.getByPrefix("message:"),
      kv.getByPrefix("check-in:"),
      kv.getByPrefix("invite:"),
      kv.get("current-invitation"),
    ]);
    const newestFirst = (items: any[]) =>
      items.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
    return c.json({
      messages: newestFirst(messages),
      checkIns: newestFirst(checkIns),
      responses: newestFirst(responses),
      invite: invite || null,
    });
  } catch (error) {
    console.log(`Admin overview error: ${error}`);
    return fail(c, "Unable to load the dashboard.", 500);
  }
});

app.put(`${prefix}/admin/invitation`, async (c) => {
  try {
    if (!(await requireAdmin(c))) return fail(c, "Your session has expired.", 401);
    const body = await readJson(c);
    if (
      typeof body?.title !== "string" ||
      typeof body?.date !== "string" ||
      typeof body?.place !== "string" ||
      !body.title.trim() ||
      !body.date.trim() ||
      !body.place.trim()
    ) {
      return fail(c, "Title, date, and place are required.");
    }
    const invite = {
      title: body.title.trim().slice(0, 120),
      date: body.date.trim().slice(0, 120),
      place: body.place.trim().slice(0, 160),
      note: String(body.note || "").trim().slice(0, 1200),
      updatedAt: new Date().toISOString(),
    };
    await kv.set("current-invitation", invite);
    return c.json({ ok: true, invite });
  } catch (error) {
    console.log(`Invitation update error: ${error}`);
    return fail(c, "Unable to save the invitation.", 500);
  }
});

app.all("*", (c) =>
  c.json(
    {
      error: "Route not found.",
      path: new URL(c.req.url).pathname,
      service: "relationship-server",
      version: 2,
    },
    404,
  )
);

Deno.serve(app.fetch);
