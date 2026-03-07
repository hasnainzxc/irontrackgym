// This file handles the root /api route, but we need separate files for each endpoint
// Since this is not the right structure, let's create a catch-all that explains the issue

export default function handler(req, res) {
  res.status(404).json({ error: "Endpoint not found. Please use specific API routes." });
}
