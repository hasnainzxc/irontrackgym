export default function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    res.status(405).end(`Method ${req.method} Not Allowed`);
    return;
  }

  const { username, password } = req.body;

  const admins = [
    { username: "imran", password: "passimran123" },
    { username: "Qazafi", password: "password123" },
  ];

  // Also check env vars for additional admins
  if (process.env.ADMIN_USERNAME && process.env.ADMIN_PASSWORD) {
    admins.push({
      username: process.env.ADMIN_USERNAME.trim(),
      password: process.env.ADMIN_PASSWORD.trim(),
    });
  }

  const match = admins.find(a =>
    a.username === username && a.password === password
  );

  if (match) {
    return res.json({ success: true, token: "fake-jwt-token" });
  }
  return res.status(401).json({ error: "Invalid credentials" });
}