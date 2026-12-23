import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { cardHtml, shareCaption } from "@/lib/post/card";
import { postArt } from "@/lib/post/art";
import { stockPhoto } from "@/lib/post/photos";
import { isLocalHost, loginRequired } from "@/lib/auth/open";
import { proxy } from "@/proxy";
import { normalise } from "@/lib/news/guardian/normalise";

const raw = { id: "education/a", sectionId: "education", sectionName: "Education", webPublicationDate: "2026-12-11T08:00:00Z", webTitle: "Student housing rents rise <fast>", webUrl: "https://www.theguardian.com/education/a", fields: { trailText: "TRAILSECRET text", body: "<p>BODYSECRET text.</p>", wordcount: "300" }, tags: [{ id: "t", webTitle: "Students" }] };
const a = normalise(raw as never, { now: new Date("2026-12-12T03:00:00Z"), ttlHours: 24, showImages: false });

describe("LinkedIn post", () => {
  it("is a newspaper page with our name, headline, artwork and source, and no Guardian body text", () => {
    const h = cardHtml(a);
    expect(h).toContain("IVY HUTS"); expect(h).toContain("Housing to Hiring"); expect(h).toContain("&lt;fast&gt;"); expect(h).toContain("<svg"); expect(h).toContain("Source: The Guardian");
    expect(h).not.toContain("SECRET"); expect(h).not.toContain("<script"); expect(h).not.toContain(">DRAFT<");
  });
  it("uses an owned photo only as a data image", () => {
    expect(cardHtml(a, { photo: "data:image/png;base64,AAAA" })).toContain('src="data:image/png;base64,AAAA"');
    expect(cardHtml(a, { photo: "https://evil.example/x.png" })).not.toContain("evil.example");
  });
  it("has a real photo for every topic and labels it illustrative", async () => {
    for (const p of ["accommodation", "rental", "real-estate", "international", "lifestyle", "company"] as const)
      for (const seed of ["a", "b"]) expect(await stockPhoto(p, seed)).toMatch(/^data:image\/jpeg;base64,/);
    const photo = await stockPhoto(a.pillar, a.id);
    expect(cardHtml(a, { photo, illustrative: true })).toContain("Illustrative photo");
    expect(cardHtml(a, { photo })).not.toContain("Illustrative photo");
  });
  it("marks demo stories so they are not posted", () => { expect(cardHtml({ ...a, demo: true })).toContain("DO NOT POST"); });
  it("caption states only headline, publisher, date and link unless a draft was written", () => {
    const c = shareCaption(a, "[Hook: x]");
    expect(c).toContain(a.title); expect(c).toContain("Reported by The Guardian"); expect(c).toContain(a.sourceUrl!); expect(c).not.toContain("SECRET");
    expect(shareCaption(a, "A written caption.")).toBe("A written caption.");
  });
  it("artwork is repeatable", () => { expect(postArt("rental", "x")).toBe(postArt("rental", "x")); });
});

describe("login switched off", () => {
  it("is off locally, on when asked or on Vercel", () => {
    expect(loginRequired({} as NodeJS.ProcessEnv)).toBe(false);
    expect(loginRequired({ REQUIRE_LOGIN: "true" } as unknown as NodeJS.ProcessEnv)).toBe(true);
    expect(loginRequired({ VERCEL: "1" } as unknown as NodeJS.ProcessEnv)).toBe(true);
  });
  it("answers only this computer", () => {
    expect(isLocalHost("localhost:3000")).toBe(true); expect(isLocalHost("127.0.0.1")).toBe(true);
    expect(isLocalHost("192.168.56.1:3000")).toBe(false); expect(isLocalHost("localhost.evil.com")).toBe(false);
    const was = process.env.REQUIRE_LOGIN; process.env.REQUIRE_LOGIN = "false";
    const req = (host: string) => proxy(new NextRequest(`http://${host}/`, { headers: { host } })).status;
    expect(req("localhost:3000")).toBe(200); expect(req("app.example.com")).toBe(403);
    process.env.REQUIRE_LOGIN = was;
  });
});
