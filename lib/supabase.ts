export interface SupabaseConfig {
  url: string;
  secretKey: string;
}

function cleanEnv(raw: string | undefined): string {
  return (raw ?? "").trim().replace(/^["']|["']$/g, "").trim();
}

export function getSupabaseConfig(): SupabaseConfig | null {
  const url = cleanEnv(process.env.SUPABASE_URL).replace(/\/+$/, "");
  const secretKey = cleanEnv(process.env.SUPABASE_SECRET_KEY) || cleanEnv(process.env.SUPABASE_SERVICE_ROLE_KEY);
  if (!url || !secretKey) return null;
  return { url, secretKey };
}

export function isSupabaseEnabled(): boolean {
  return getSupabaseConfig() !== null;
}

function authHeaders(cfg: SupabaseConfig, extra?: Record<string, string>): Record<string, string> {
  // New sb_secret_ keys are not JWTs and must ONLY be sent in `apikey` (sending them in Authorization: Bearer fails).
  const base: Record<string, string> = { apikey: cfg.secretKey };
  if (!cfg.secretKey.startsWith("sb_secret_")) {
    base.Authorization = `Bearer ${cfg.secretKey}`;
  }
  return { ...base, ...extra };
}

async function sbFetch(url: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(url, init);
  } catch (err) {
    const cause = (err as { cause?: { code?: string; message?: string } })?.cause;
    const detail = cause?.code || cause?.message || (err instanceof Error ? err.message : String(err));
    const host = (() => {
      try {
        return new URL(url).host;
      } catch {
        return "(invalid SUPABASE_URL)";
      }
    })();
    throw new Error(`Cannot reach Supabase (${host}): ${detail}`);
  }
}

export async function sbSelect<T>(table: string, query: string): Promise<T[]> {
  const cfg = getSupabaseConfig();
  if (!cfg) throw new Error("Supabase is not configured.");
  const res = await sbFetch(`${cfg.url}/rest/v1/${table}?${query}`, {
    headers: authHeaders(cfg, { Accept: "application/json" }),
    cache: "no-store",
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`Supabase select ${table} failed (${res.status}): ${detail}`);
  }
  return (await res.json()) as T[];
}

export async function sbUpsert(table: string, row: Record<string, unknown>, onConflict: string): Promise<void> {
  const cfg = getSupabaseConfig();
  if (!cfg) throw new Error("Supabase is not configured.");
  const res = await sbFetch(`${cfg.url}/rest/v1/${table}?on_conflict=${encodeURIComponent(onConflict)}`, {
    method: "POST",
    headers: authHeaders(cfg, {
      "Content-Type": "application/json",
      Prefer: "resolution=merge-duplicates,return=minimal",
    }),
    body: JSON.stringify(row),
    cache: "no-store",
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`Supabase upsert ${table} failed (${res.status}): ${detail}`);
  }
}

export async function sbReadKv<T>(key: string, fallback: T): Promise<T> {
  const rows = await sbSelect<{ value: T }>("kv_store", `key=eq.${encodeURIComponent(key)}&select=value&limit=1`);
  return rows.length > 0 ? rows[0].value : fallback;
}

export async function sbWriteKv(key: string, value: unknown): Promise<void> {
  await sbUpsert("kv_store", { key, value, updated_at: new Date().toISOString() }, "key");
}

export async function sbUploadObject(bucket: string, name: string, data: Buffer, contentType: string): Promise<void> {
  const cfg = getSupabaseConfig();
  if (!cfg) throw new Error("Supabase is not configured.");
  const res = await sbFetch(`${cfg.url}/storage/v1/object/${encodeURIComponent(bucket)}/${encodeURIComponent(name)}`, {
    method: "POST",
    headers: authHeaders(cfg, {
      "Content-Type": contentType,
      "x-upsert": "true",
    }),
    body: new Uint8Array(data),
    cache: "no-store",
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`Supabase upload failed (${res.status}): ${detail}`);
  }
}

export async function sbDownloadObject(bucket: string, name: string): Promise<Buffer | null> {
  const cfg = getSupabaseConfig();
  if (!cfg) throw new Error("Supabase is not configured.");
  const res = await sbFetch(`${cfg.url}/storage/v1/object/authenticated/${encodeURIComponent(bucket)}/${encodeURIComponent(name)}`, {
    headers: authHeaders(cfg),
    cache: "no-store",
  });
  if (res.status === 404 || res.status === 400) return null;
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`Supabase download failed (${res.status}): ${detail}`);
  }
  return Buffer.from(await res.arrayBuffer());
}
