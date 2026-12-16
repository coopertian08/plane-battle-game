import assert from "node:assert/strict";
import test from "node:test";

async function render() {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(workerUrl.href);
  return worker.fetch(new Request("http://localhost/", { headers: { accept: "text/html" } }), { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } }, { waitUntil() {}, passThroughOnException() {} });
}

test("server-renders the steel front game shell", async () => {
  const response = await render();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);
  const html = await response.text();
  assert.match(html, /<title>坦克大战 1944 · 二战装甲战<\/title>/i);
  assert.match(html, /<canvas/i);
  assert.match(html, /钢铁前线/);
  assert.match(html, /坦克大战/);
  assert.match(html, /选择你的坦克/);
  assert.match(html, /W\/S 前进后退/);
  assert.match(html, /tank-sherman\.png/);
  assert.match(html, /M4A3E8 SHERMAN/);
  assert.match(html, /T-34-85/);
  assert.match(html, /TIGER I/);
  assert.match(html, /守住村口/);
  assert.doesNotMatch(html, /飞机大战|当前战机|Codex|Building your site/);
});
