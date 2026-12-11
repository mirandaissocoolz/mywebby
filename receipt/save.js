// Saves a printed receipt to Supabase for the receipt wall: uploads the photo (as it came out on the
// receipt) to the "receipts" bucket, then adds the row with leave_receipt, which hands back the
// visitor number. The table, bucket and function are set up by /supabase/receipts.sql.
// Resolves to the visitor number, or null if anything fails (the receipt still prints).

export const SUPABASE_URL = "https://nioduagbvcawrgfhjfog.supabase.co";
const ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5pb2R1YWdidmNhd3JnZmhqZm9nIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODE4OTA3NjksImV4cCI6MjA5NzQ2Njc2OX0.PcgwFXrTjJpSWHbmwMkS2wtJtzlHki8WtYG95FP9I3k";
export const auth = { apikey: ANON_KEY, Authorization: `Bearer ${ANON_KEY}` };

// photoSrc: the receipt photo's URL (a blob: or data: URL), or null; times: { home, about, resume } in ms
export async function saveReceipt(photoSrc, times) {
  try {
    let photo = null;
    if (photoSrc) {
      const blob = await (await fetch(photoSrc)).blob();
      const ext = blob.type === "image/png" ? "png" : "jpg";
      photo = `${crypto.randomUUID()}.${ext}`;
      const up = await fetch(`${SUPABASE_URL}/storage/v1/object/receipts/${photo}`, {
        method: "POST",
        headers: { ...auth, "Content-Type": blob.type || "image/jpeg", "x-upsert": "false" },
        body: blob,
      });
      if (!up.ok) { console.warn("receipt photo upload:", up.status); photo = null; }
    }
    const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/leave_receipt`, {
      method: "POST",
      headers: { ...auth, "Content-Type": "application/json" },
      body: JSON.stringify({
        p_photo: photo,
        p_home: Math.round(times.home || 0),
        p_about: Math.round(times.about || 0),
        p_resume: Math.round(times.resume || 0),
      }),
    });
    if (!r.ok) throw new Error("leave_receipt " + r.status);
    const n = Number(await r.json());
    return Number.isFinite(n) && n > 0 ? n : null;
  } catch (e) {
    console.warn("receipt not saved:", e);
    return null;
  }
}
