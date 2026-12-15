// Serves a small page for any path, so the end-to-end tests have websites to open.
import { createServer } from "node:http";



const PORT = 4179;

createServer((request, response) => {
  if (request.url === "/favicon.ico") {
    response.writeHead(404).end();

    return;
  }

  const path = new URL(request.url, "http://localhost").pathname.replace(/[^\w/-]/g, "");

  response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
  response.end(`<!doctype html><title>Page ${path}</title><h1>${path}</h1>`);
}).listen(PORT, () => {
  console.log(`Test pages on http://localhost:${PORT}`);
});
