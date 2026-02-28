import express from "express";
import { createClient } from "@supabase/supabase-js";

const app = express();
app.use(express.json());

// Get your Supabase credentials from Vercel Environment Variables
const SUPABASE_URL = process.env.SUPABASE_URL || "";
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || "";

// Initialize Supabase client
const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// --- API Routes ---

app.post("/api/login", (req, res) => {
  const { username, password } = req.body;
  const adminUser = (process.env.ADMIN_USERNAME || "admin").trim();
  const adminPass = (process.env.ADMIN_PASSWORD || "password123").trim();
  if (username === adminUser && password === adminPass) {
    return res.json({ success: true, token: "fake-jwt-token" });
  }
  return res.status(401).json({ error: "Invalid credentials" });
});

// GET all users
app.get("/api/users", async (req, res) => {
  try {
    const { data, error } = await supabase
      .from("users")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) throw error;
    res.json(data || []);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// ADD a new user
app.post("/api/users", async (req, res) => {
  try {
    const newUser = {
      id: Date.now().toString(),
      ...req.body,
      created_at: new Date().toISOString(),
    };

    const { data, error } = await supabase
      .from("users")
      .insert([newUser])
      .select();

    if (error) {
      console.error("Supabase Insert Error:", error);
      throw error;
    }
    res.status(201).json(data[0]);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// UPDATE a user
app.put("/api/users/:id", async (req, res) => {
  try {
    const { data, error } = await supabase
      .from("users")
      .update({ ...req.body, updated_at: new Date().toISOString() })
      .eq("id", req.params.id)
      .select();

    if (error) throw error;
    res.json(data[0]);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// DELETE a user
app.delete("/api/users/:id", async (req, res) => {
  try {
    const { error } = await supabase
      .from("users")
      .delete()
      .eq("id", req.params.id);

    if (error) throw error;
    res.status(204).send();
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// SEARCH a user (Public Check Status)
app.get("/api/search", async (req, res) => {
  try {
    const { name, phone } = req.query;
    const { data, error } = await supabase
      .from("users")
      .select("*")
      .ilike("name", `%${name}%`)
      .eq("phone", phone)
      .single();

    if (error) throw error;
    if (!data) return res.status(404).json({ error: "User not found" });
    res.json(data);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// GET revenue stats
app.get("/api/stats", async (req, res) => {
  try {
    const { data: users, error } = await supabase.from("users").select("*");
    if (error) throw error;

    const now = new Date();
    let monthlyRevenue = 0, yearlyRevenue = 0, outstanding = 0;

    users?.forEach((user: any) => {
      const fee = parseFloat(user.monthly_fee || 0);
      const lastPaid = new Date(user.last_payment_date);
      const expiry = new Date(user.subscription_expiry);
      
      if (expiry > now) monthlyRevenue += fee;
      else outstanding += fee;
      
      if (lastPaid.getFullYear() === now.getFullYear()) {
        yearlyRevenue += parseFloat(user.total_paid || 0);
      }
    });

    res.json({ monthlyRevenue, yearlyRevenue, outstanding });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.get("/api/health", (req, res) => {
  res.json({ status: "ok", using: "supabase", time: new Date().toISOString() });
});

export default app;
