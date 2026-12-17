/* Gym Membership and Fitness Tracker — demo preview cloud sync API.
   Stores the whole demo state as ONE JSON blob ("gym-state.json") in the
   Vercel Blob store connected to this project, so a member registered on
   one system/browser appears on every other system that opens the preview.
   The Blob token is read automatically from the BLOB_READ_WRITE_TOKEN
   environment variable by @vercel/blob — it is never handled in code.

   Contract:
     GET        -> 200 { state, updatedAt }   (cloud state exists)
                -> 404 { error: "empty" }     (nothing stored yet)
     PUT / POST    body { state, updatedAt }  (state.members must be an array)
                -> 200 { ok: true, updatedAt }
                -> 400 { error: "..." }       (invalid body)
     anything else -> 405, unexpected failure -> 500 { error: "..." }

   Conflict policy: last-write-wins by updatedAt (ms epoch). This is a demo
   store for a college project preview, not a production database — the real
   Spring Boot app (localhost:8085) keeps its own database. */

import { put, list } from "@vercel/blob";

const PATHNAME = "gym-state.json";

function sendJson(res, status, payload) {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.status(status).json(payload);
}

async function readBody(req) {
  // Vercel's Node runtime pre-parses JSON bodies into req.body, but stay
  // robust for string bodies and raw streams (local tests, other runtimes).
  if (req.body !== undefined && req.body !== null && req.body !== "") {
    return typeof req.body === "string" ? JSON.parse(req.body) : req.body;
  }
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const text = Buffer.concat(chunks).toString("utf8").trim();
  return text ? JSON.parse(text) : null;
}

/* Handler factory so unit tests can inject a mocked Blob client + fetch.
   The default export below is wired to the real @vercel/blob functions. */
export function createHandler(blob = { put, list }, fetchFn = fetch) {
  return async function handler(req, res) {
    try {
      if (req.method === "GET") {
        const { blobs } = await blob.list({ prefix: PATHNAME, limit: 1 });
        const found = (blobs || []).find((b) => b.pathname === PATHNAME);
        if (!found) return sendJson(res, 404, { error: "empty" });
        // Cache-busting query + no-store: always read the freshest copy.
        const separator = found.url.includes("?") ? "&" : "?";
        const response = await fetchFn(found.url + separator + "t=" + Date.now(), {
          cache: "no-store",
        });
        if (!response.ok) {
          return sendJson(res, 500, { error: "Could not read stored demo state." });
        }
        const stored = await response.json();
        if (!stored || !stored.state || !Array.isArray(stored.state.members)) {
          return sendJson(res, 404, { error: "empty" });
        }
        return sendJson(res, 200, {
          state: stored.state,
          updatedAt: Number(stored.updatedAt) || 0,
        });
      }

      if (req.method === "PUT" || req.method === "POST") {
        let body;
        try {
          body = await readBody(req);
        } catch (e) {
          return sendJson(res, 400, { error: "Request body must be valid JSON." });
        }
        if (!body || !body.state || !Array.isArray(body.state.members)) {
          return sendJson(res, 400, {
            error: "Expected JSON body { state, updatedAt } with state.members as an array.",
          });
        }
        const updatedAt = Number(body.updatedAt) || Date.now();
        await blob.put(PATHNAME, JSON.stringify({ state: body.state, updatedAt }), {
          access: "public",
          addRandomSuffix: false,
          allowOverwrite: true,
          cacheControlMaxAge: 0,
          contentType: "application/json",
        });
        return sendJson(res, 200, { ok: true, updatedAt });
      }

      res.setHeader("Allow", "GET, PUT, POST");
      return sendJson(res, 405, { error: "Method not allowed." });
    } catch (error) {
      // Message only — never include credentials or environment values.
      const message = String((error && error.message) || error || "Unknown error").slice(0, 200);
      return sendJson(res, 500, { error: message });
    }
  };
}

export default createHandler();
