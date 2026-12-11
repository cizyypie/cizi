import { createHash, randomBytes } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { isSupabaseEnabled, sbReadKv, sbWriteKv } from "./supabase";

const AUTH_FILE = path.join(process.cwd(), "data", "canva-auth.json");
const CANVA_AUTHORIZE_URL = "https://www.canva.com/api/oauth/authorize";
const CANVA_TOKEN_URL = "https://api.canva.com/rest/v1/oauth/token";
const CANVA_IMPORTS_URL = "https://api.canva.com/rest/v1/imports";
const CANVA_SCOPES = "design:content:write design:content:read design:meta:read";
const PPTX_MIME = "application/vnd.openxmlformats-officedocument.presentationml.presentation";
const DEFAULT_REDIRECT_URI = "http://127.0.0.1:3000/api/canva/callback";

export interface CanvaConfig {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
}

interface StoredCanvaAuth {
  accessToken?: string;
  refreshToken?: string;
  expiresAt?: number;
  pending?: {
    state: string;
    codeVerifier: string;
    createdAt: number;
  };
}

export interface CanvaStatus {
  configured: boolean;
  connected: boolean;
  redirectUri: string;
}

export function getCanvaConfig(): CanvaConfig | null {
  const clientId = process.env.CANVA_CLIENT_ID?.trim();
  const clientSecret = process.env.CANVA_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) return null;
  const redirectUri = process.env.CANVA_REDIRECT_URI?.trim() || DEFAULT_REDIRECT_URI;
  return { clientId, clientSecret, redirectUri };
}

export function getCanvaRedirectUri(): string {
  return process.env.CANVA_REDIRECT_URI?.trim() || DEFAULT_REDIRECT_URI;
}

function base64Url(buf: Buffer): string {
  return buf.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function createPkcePair(): { state: string; codeVerifier: string; codeChallenge: string } {
  const state = base64Url(randomBytes(24));
  const codeVerifier = base64Url(randomBytes(48));
  const codeChallenge = base64Url(createHash("sha256").update(codeVerifier).digest());
  return { state, codeVerifier, codeChallenge };
}

export function buildAuthorizeUrl(config: CanvaConfig, state: string, codeChallenge: string): string {
  const params = new URLSearchParams({
    response_type: "code",
    client_id: config.clientId,
    redirect_uri: config.redirectUri,
    scope: CANVA_SCOPES,
    state,
    code_challenge: codeChallenge,
    code_challenge_method: "s256",
  });
  return `${CANVA_AUTHORIZE_URL}?${params.toString()}`;
}

/** Canva caps Import-Metadata titles at 50 characters and requires UTF-8 base64. */
export function buildImportMetadataHeader(title: string): string {
  const clean = (title.trim() || "Untitled").slice(0, 50);
  const title_base64 = Buffer.from(clean, "utf8").toString("base64");
  return JSON.stringify({ title_base64, mime_type: PPTX_MIME });
}

export function extractImportedDesign(payload: unknown): { designId: string; editUrl: string } | null {
  const job = (payload as { job?: Record<string, unknown> } | null)?.job;
  if (!job) return null;
  const result = job.result as { designs?: Array<Record<string, unknown>>; design?: Record<string, unknown> } | undefined;
  const design =
    result?.designs?.[0] ??
    result?.design ??
    (job.design as Record<string, unknown> | undefined);
  if (!design) return null;

  const id = typeof design.id === "string" ? design.id : null;
  const urls = design.urls as { edit_url?: unknown } | undefined;
  const editUrl =
    typeof urls?.edit_url === "string"
      ? urls.edit_url
      : typeof design.edit_url === "string"
        ? design.edit_url
        : null;

  if (!id || !editUrl) return null;
  return { designId: id, editUrl };
}

async function readAuth(): Promise<StoredCanvaAuth> {
  if (isSupabaseEnabled()) {
    return sbReadKv<StoredCanvaAuth>("canva-auth", {});
  }
  try {
    return JSON.parse(await readFile(AUTH_FILE, "utf8")) as StoredCanvaAuth;
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return {};
    throw err;
  }
}

async function writeAuth(auth: StoredCanvaAuth): Promise<void> {
  if (isSupabaseEnabled()) {
    await sbWriteKv("canva-auth", auth);
    return;
  }
  await mkdir(path.dirname(AUTH_FILE), { recursive: true });
  const tmp = `${AUTH_FILE}.tmp`;
  await writeFile(tmp, JSON.stringify(auth, null, 2), "utf8");
  await rename(tmp, AUTH_FILE);
}

export async function getCanvaStatus(): Promise<CanvaStatus> {
  const config = getCanvaConfig();
  const auth = await readAuth();
  return {
    configured: Boolean(config),
    connected: Boolean(config && (auth.accessToken || auth.refreshToken)),
    redirectUri: getCanvaRedirectUri(),
  };
}

export async function startCanvaAuth(): Promise<string> {
  const config = getCanvaConfig();
  if (!config) {
    throw new Error("Canva is not configured. Add CANVA_CLIENT_ID and CANVA_CLIENT_SECRET to .env.local.");
  }
  const { state, codeVerifier, codeChallenge } = createPkcePair();
  const auth = await readAuth();
  await writeAuth({
    ...auth,
    pending: { state, codeVerifier, createdAt: Date.now() },
  });
  return buildAuthorizeUrl(config, state, codeChallenge);
}

async function requestToken(config: CanvaConfig, body: URLSearchParams): Promise<{ accessToken: string; refreshToken?: string; expiresAt: number }> {
  const basic = Buffer.from(`${config.clientId}:${config.clientSecret}`).toString("base64");
  const res = await fetch(CANVA_TOKEN_URL, {
    method: "POST",
    headers: {
      Authorization: `Basic ${basic}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: body.toString(),
  });
  const data = (await res.json().catch(() => ({}))) as {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
    error_description?: string;
    error?: string;
  };
  if (!res.ok || !data.access_token) {
    throw new Error(data.error_description || data.error || `Canva token request failed (${res.status}).`);
  }
  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
    expiresAt: Date.now() + (data.expires_in ?? 3600) * 1000,
  };
}

export async function completeCanvaAuth(code: string, state: string): Promise<void> {
  const config = getCanvaConfig();
  if (!config) throw new Error("Canva is not configured.");

  const auth = await readAuth();
  if (!auth.pending || auth.pending.state !== state) {
    throw new Error("Invalid or expired Canva OAuth state. Please try connecting again.");
  }

  const tokens = await requestToken(
    config,
    new URLSearchParams({
      grant_type: "authorization_code",
      code,
      code_verifier: auth.pending.codeVerifier,
      redirect_uri: config.redirectUri,
    }),
  );

  await writeAuth({
    accessToken: tokens.accessToken,
    refreshToken: tokens.refreshToken ?? auth.refreshToken,
    expiresAt: tokens.expiresAt,
  });
}

export async function disconnectCanva(): Promise<void> {
  await writeAuth({});
}

export async function getValidCanvaAccessToken(): Promise<string> {
  const config = getCanvaConfig();
  if (!config) {
    throw new Error("Canva is not configured. Add CANVA_CLIENT_ID and CANVA_CLIENT_SECRET to .env.local.");
  }
  const auth = await readAuth();
  if (auth.accessToken && auth.expiresAt && auth.expiresAt > Date.now() + 60_000) {
    return auth.accessToken;
  }
  if (!auth.refreshToken) {
    throw new Error("Canva is not connected. Connect your Canva account in Settings first.");
  }
  const refreshed = await requestToken(
    config,
    new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: auth.refreshToken,
    }),
  );
  await writeAuth({
    accessToken: refreshed.accessToken,
    refreshToken: refreshed.refreshToken ?? auth.refreshToken,
    expiresAt: refreshed.expiresAt,
  });
  return refreshed.accessToken;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Uploads a PPTX buffer to Canva's Design Imports API and polls until the editable design is ready. */
export async function importPptxToCanva(title: string, pptx: Buffer): Promise<{ designId: string; editUrl: string }> {
  const token = await getValidCanvaAccessToken();
  const startRes = await fetch(CANVA_IMPORTS_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/octet-stream",
      "Import-Metadata": buildImportMetadataHeader(title),
    },
    body: new Uint8Array(pptx),
  });

  const startData = (await startRes.json().catch(() => ({}))) as {
    job?: { id?: string; status?: string; error?: { message?: string } };
    message?: string;
    code?: string;
  };
  if (!startRes.ok || !startData.job?.id) {
    throw new Error(startData.message || startData.job?.error?.message || `Canva import failed (${startRes.status}).`);
  }

  const immediate = extractImportedDesign(startData);
  if (startData.job.status === "success" && immediate) return immediate;

  const jobId = startData.job.id;
  for (let attempt = 0; attempt < 30; attempt++) {
    await sleep(1000);
    const pollRes = await fetch(`${CANVA_IMPORTS_URL}/${encodeURIComponent(jobId)}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const pollData = (await pollRes.json().catch(() => ({}))) as {
      job?: { status?: string; error?: { message?: string; code?: string } };
      message?: string;
    };
    if (!pollRes.ok) {
      throw new Error(pollData.message || `Canva import status check failed (${pollRes.status}).`);
    }
    if (pollData.job?.status === "success") {
      const design = extractImportedDesign(pollData);
      if (design) return design;
      throw new Error("Canva finished importing, but did not return an edit URL.");
    }
    if (pollData.job?.status === "failed") {
      throw new Error(pollData.job.error?.message || "Canva could not import this design.");
    }
  }

  throw new Error("Timed out waiting for Canva to finish importing the design.");
}
