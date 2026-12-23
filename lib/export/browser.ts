import "server-only";
import fs from "node:fs";
import puppeteer from "puppeteer-core";

const CANDIDATES = [
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe", "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe", "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  "/usr/bin/chromium", "/usr/bin/chromium-browser", "/usr/bin/google-chrome", "/usr/bin/google-chrome-stable",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
];
export function findBrowser(env = process.env): string | null {
  if (env.VERCEL) return "@sparticuz/chromium";
  if (env.CHROMIUM_PATH && fs.existsSync(env.CHROMIUM_PATH)) return env.CHROMIUM_PATH;
  return CANDIDATES.find((p) => fs.existsSync(p)) ?? null;
}
export class NoBrowserError extends Error { constructor() { super("No Chrome, Edge or Chromium found. Set CHROMIUM_PATH to its executable to enable PDF and PNG downloads."); } }

let chain: Promise<unknown> = Promise.resolve();
/** One render at a time: a browser per request is heavy. */
function serial<T>(fn: () => Promise<T>): Promise<T> { const r = chain.then(fn, fn); chain = r.catch(() => undefined); return r; }

async function withPage<T>(html: string, width: number, fn: (page: import("puppeteer-core").Page) => Promise<T>): Promise<T> {
  const exe = findBrowser(); if (!exe) throw new NoBrowserError();
  return serial(async () => {
    let executablePath = exe, args = ["--disable-gpu"];
    if (exe === "@sparticuz/chromium") { const { default: chromium } = await import("@sparticuz/chromium"); executablePath = await chromium.executablePath(); args = chromium.args; }
    const browser = await puppeteer.launch({ executablePath, headless: exe === "@sparticuz/chromium" ? "shell" : true, args });
    try {
      const page = await browser.newPage();
      await page.setJavaScriptEnabled(false);
      await page.setRequestInterception(true);
      page.on("request", (r) => { if (r.url().startsWith("data:") || r.url() === "about:blank") void r.continue(); else void r.abort(); });
      await page.setViewport({ width, height: 800, deviceScaleFactor: 2 });
      await page.setContent(html, { waitUntil: "load", timeout: 15_000 });
      return await fn(page);
    } finally { await browser.close().catch(() => undefined); }
  });
}
export const renderPdf = (html: string) => withPage(html, 900, async (p) => Buffer.from(await p.pdf({ format: "A4", printBackground: true, preferCSSPageSize: true })));
/** With `size`, the image is exactly that many pixels; without it, the whole page at double resolution. */
export const renderPng = (html: string, size?: { width: number; height: number }) => withPage(html, size?.width ?? 1080, async (p) => {
  if (size) await p.setViewport({ ...size, deviceScaleFactor: 1 });
  return Buffer.from(await p.screenshot({ type: "png", fullPage: !size }));
});
