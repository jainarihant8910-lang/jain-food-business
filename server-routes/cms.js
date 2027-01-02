const { send, sb, bearer, staff } = require("../lib/cbs");
const EDITORS = ["super_admin","principal","vice_principal","admissions","office"];
module.exports = async function handler(req, res) {
  try {
    if (req.method === "GET") {
      const token = bearer(req);
      if (token) {
        const auth = await staff(req, EDITORS);
        if (auth.error) return send(res, auth.error.status, { error: auth.error.message });
        const [draft, published, versions] = await Promise.all([
          sb("/rest/v1/website_cms_drafts?id=eq.main&select=content,updated_at&limit=1", { token: auth.token }),
          sb("/rest/v1/website_cms_public?id=eq.main&select=content,published_at&limit=1", { token: auth.token }),
          sb("/rest/v1/website_cms_versions?select=id,content,published_by,created_at&order=created_at.desc&limit=20", { token: auth.token })
        ]);
        return send(res, 200, { draft: draft[0]?.content || null, published: published[0]?.content || null, versions, updatedAt: draft[0]?.updated_at || null, publishedAt: published[0]?.published_at || null });
      }
      const rows = await sb("/rest/v1/website_cms_public?id=eq.main&select=content,published_at&limit=1");
      return send(res, 200, { content: rows[0]?.content || null, publishedAt: rows[0]?.published_at || null });
    }
    if (req.method === "PUT") {
      const auth = await staff(req, EDITORS);
      if (auth.error) return send(res, auth.error.status, { error: auth.error.message });
      const content = req.body?.content;
      if (!Array.isArray(content) || content.length > 200 || JSON.stringify(content).length > 500000) return send(res, 400, { error: "CMS content must be a valid section array under 500 KB." });
      const rows = await sb("/rest/v1/website_cms_drafts?on_conflict=id&select=id,updated_at", { method: "POST", token: auth.token, body: { id: "main", content, updated_by: auth.user.id }, headers: { Prefer: "resolution=merge-duplicates,return=representation" } });
      return send(res, 200, { ok: true, updatedAt: rows[0]?.updated_at || null });
    }
    if (req.method === "DELETE") {
      const auth = await staff(req, EDITORS);
      if (auth.error) return send(res, auth.error.status, { error: auth.error.message });
      await sb("/rest/v1/website_cms_drafts?id=eq.main", { method: "DELETE", token: auth.token });
      return send(res, 200, { ok: true });
    }
    if (req.method === "POST") {
      const auth = await staff(req, EDITORS);
      if (auth.error) return send(res, auth.error.status, { error: auth.error.message });
      const draft = await sb("/rest/v1/website_cms_drafts?id=eq.main&select=content&limit=1", { token: auth.token });
      if (!draft.length || !Array.isArray(draft[0].content)) return send(res, 409, { error: "Save a valid CMS draft before publishing." });
      const snapshot = await sb("/rest/v1/website_cms_versions?select=id,created_at", { method: "POST", token: auth.token, body: { content: draft[0].content, published_by: auth.user.id }, headers: { Prefer: "return=representation" } });
      const rows = await sb("/rest/v1/website_cms_public?on_conflict=id&select=id,published_at", { method: "POST", token: auth.token, body: { id: "main", content: draft[0].content, published_by: auth.user.id, published_at: new Date().toISOString() }, headers: { Prefer: "resolution=merge-duplicates,return=representation" } });
      return send(res, 200, { ok: true, publishedAt: rows[0]?.published_at || null, version: snapshot[0] || null });
    }
    return send(res, 405, { error: "Method not allowed." });
  } catch (error) {
    return send(res, error.status && error.status < 500 ? error.status : 500, { error: error.status ? "CMS request could not be completed." : "CMS backend is unavailable." });
  }
};