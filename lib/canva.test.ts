import { describe, expect, it } from "vitest";
import {
  buildAuthorizeUrl,
  buildImportMetadataHeader,
  createPkcePair,
  extractImportedDesign,
} from "./canva";

describe("canva helpers", () => {
  it("generates PKCE verifier, challenge, and state", () => {
    const a = createPkcePair();
    const b = createPkcePair();
    expect(a.state).not.toBe(b.state);
    expect(a.codeVerifier.length).toBeGreaterThan(30);
    expect(a.codeChallenge).not.toBe(a.codeVerifier);
    expect(a.codeChallenge).not.toMatch(/[+/=]/);
  });

  it("builds a valid OAuth authorize URL with PKCE params", () => {
    const url = new URL(
      buildAuthorizeUrl(
        { clientId: "cid_123", clientSecret: "sec", redirectUri: "http://127.0.0.1:3000/api/canva/callback" },
        "state_abc",
        "challenge_xyz",
      ),
    );
    expect(url.origin + url.pathname).toBe("https://www.canva.com/api/oauth/authorize");
    expect(url.searchParams.get("response_type")).toBe("code");
    expect(url.searchParams.get("client_id")).toBe("cid_123");
    expect(url.searchParams.get("redirect_uri")).toBe("http://127.0.0.1:3000/api/canva/callback");
    expect(url.searchParams.get("state")).toBe("state_abc");
    expect(url.searchParams.get("code_challenge")).toBe("challenge_xyz");
    expect(url.searchParams.get("code_challenge_method")).toBe("s256");
    expect(url.searchParams.get("scope")).toContain("design:content:write");
  });

  it("encodes Import-Metadata title in base64 and caps at 50 chars", () => {
    const longTitle = "A".repeat(80);
    const meta = JSON.parse(buildImportMetadataHeader(longTitle)) as { title_base64: string; mime_type: string };
    expect(Buffer.from(meta.title_base64, "base64").toString("utf8")).toHaveLength(50);
    expect(meta.mime_type).toBe("application/vnd.openxmlformats-officedocument.presentationml.presentation");
  });

  it("extracts designId and editUrl from both result.designs[] and job.design shapes", () => {
    expect(
      extractImportedDesign({
        job: {
          status: "success",
          result: {
            designs: [{ id: "DAF1", urls: { edit_url: "https://www.canva.com/design/DAF1/edit" } }],
          },
        },
      }),
    ).toEqual({ designId: "DAF1", editUrl: "https://www.canva.com/design/DAF1/edit" });

    expect(
      extractImportedDesign({
        job: {
          status: "success",
          design: { id: "DAF2", urls: { edit_url: "https://www.canva.com/design/DAF2/edit" } },
        },
      }),
    ).toEqual({ designId: "DAF2", editUrl: "https://www.canva.com/design/DAF2/edit" });
  });
});
