export default function handler(req, res) {
  res.json({ status: "ok", using: "supabase", time: new Date().toISOString() });
}