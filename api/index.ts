import express from "express";
import { createClient } from "@supabase/supabase-js";
import fs from "fs";
import path from "path";

const app = express();
app.use(express.json());

// Get your Supabase credentials from Vercel Environment Variables
const SUPABASE_URL = process.env.SUPABASE_URL || "";
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || "";

console.log("SUPABASE_URL:", SUPABASE_URL ? "set" : "not set");
console.log("SUPABASE_ANON_KEY:", SUPABASE_ANON_KEY ? "set" : "not set");

// Check if Supabase is configured
const isSupabaseConfigured = SUPABASE_URL && SUPABASE_ANON_KEY;
console.log("isSupabaseConfigured:", isSupabaseConfigured);

// Initialize Supabase client only if configured
let supabase: any = null;
if (isSupabaseConfigured) {
  supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
}

// Local file storage fallback
const USERS_DIR = path.join(process.cwd(), "data", "users");

const parseMD = (content: string) => {
  const users: any[] = [];
  const blocks = content.split(/---/).filter((b: string) => b.trim().length > 0);
  for (const block of blocks) {
    const lines = block.trim().split("\n");
    const data: any = {};
    let hasData = false;
    lines.forEach((line: string) => {
      const colonIndex = line.indexOf(":");
      if (colonIndex !== -1) {
        const key = line.substring(0, colonIndex).trim();
        const value = line.substring(colonIndex + 1).trim();
        if (key) {
          data[key] = value;
          hasData = true;
        }
      }
    });
    if (hasData) users.push(data);
  }
  return users;
};

const getUsersLocal = () => {
  if (!fs.existsSync(USERS_DIR)) return [];
  const files = fs.readdirSync(USERS_DIR).filter((f: string) => f.endsWith(".md"));
  let allUsers: any[] = [];
  for (const file of files) {
    try {
      const content = fs.readFileSync(path.join(USERS_DIR, file), "utf-8");
      const users = parseMD(content);
      allUsers = [...allUsers, ...users];
    } catch (err) {
      console.error(`Error reading file ${file}:`, err);
    }
  }
  return allUsers;
};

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
    if (isSupabaseConfigured) {
      const { data, error } = await supabase
        .from("users")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) throw error;
      // Map snake_case to camelCase for frontend compatibility
      const mapped = (data || []).map((user: any) => ({
        ...user,
        monthlyFee: user.monthlyFee ?? user.monthly_fee,
        admissionFee: user.admissionFee ?? user.admission_fee,
        lastPaymentDate: user.lastPaymentDate ?? user.last_payment_date,
        subscriptionExpiry: user.subscriptionExpiry ?? user.subscription_expiry,
        subscriptionDurationDays: user.subscriptionDurationDays ?? user.subscription_duration_days,
        totalPaid: user.totalPaid ?? user.total_paid,
      }));
      res.json(mapped);
    } else {
      res.json(getUsersLocal());
    }
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// ADD a new user
app.post("/api/users", async (req, res) => {
  try {
    const { monthlyFee, lastPaymentDate, subscriptionExpiry, subscriptionDurationDays, totalPaid, admissionFee, ...rest } = req.body;
    
    const newUser = {
      id: Date.now().toString(),
      ...rest,
      monthlyFee: monthlyFee || null,
      admissionFee: admissionFee || null,
      lastPaymentDate: lastPaymentDate || null,
      subscriptionExpiry: subscriptionExpiry || null,
      subscriptionDurationDays: subscriptionDurationDays || null,
      totalPaid: totalPaid || null,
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
    const { monthlyFee, lastPaymentDate, subscriptionExpiry, subscriptionDurationDays, totalPaid, admissionFee, ...rest } = req.body;
    
    const updateData = {
      ...rest,
      monthlyFee: monthlyFee ?? undefined,
      admissionFee: admissionFee ?? undefined,
      lastPaymentDate: lastPaymentDate ?? undefined,
      subscriptionExpiry: subscriptionExpiry ?? undefined,
      subscriptionDurationDays: subscriptionDurationDays ?? undefined,
      totalPaid: totalPaid ?? undefined,
      updated_at: new Date().toISOString(),
    };

    const { data, error } = await supabase
      .from("users")
      .update(updateData)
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
    
    // Map snake_case to camelCase for frontend compatibility
    const mapped = {
      ...data,
      monthlyFee: data.monthlyFee ?? data.monthly_fee,
      admissionFee: data.admissionFee ?? data.admission_fee,
      lastPaymentDate: data.lastPaymentDate ?? data.last_payment_date,
      subscriptionExpiry: data.subscriptionExpiry ?? data.subscription_expiry,
      subscriptionDurationDays: data.subscriptionDurationDays ?? data.subscription_duration_days,
      totalPaid: data.totalPaid ?? data.total_paid,
    };
    res.json(mapped);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// GET revenue stats
app.get("/api/stats", async (req, res) => {
  try {
    // Quick test
    return res.json({ test: "hello", isSupabaseConfigured, time: new Date().toISOString() });
    
    /*
    let users: any[] = [];
    
    console.log("=== STATS ENDPOINT CALLED ===");
    console.log("isSupabaseConfigured:", isSupabaseConfigured);
    
    if (isSupabaseConfigured) {
      console.log("Fetching from Supabase...");
      const { data, error } = await supabase.from("users").select("*");
      console.log("Supabase response - data:", data?.length, "error:", error);
      if (error) {
        console.log("Supabase error:", JSON.stringify(error));
        throw error;
      }
      users = data || [];
    } else {
      console.log("Using local storage...");
      users = getUsersLocal();
    }

    console.log("Total users:", users.length);
    
    const now = new Date();
    console.log("Current date:", now.toISOString());
    let monthlyRevenue = 0, yearlyRevenue = 0, outstanding = 0;

    users.forEach((user: any) => {
      // Supabase uses camelCase field names
      const fee = parseFloat(user.monthlyFee || user.monthly_fee || 0);
      const lastPaid = new Date(user.lastPaymentDate || user.last_payment_date || "1970-01-01");
      const expiry = new Date(user.subscriptionExpiry || user.subscription_expiry || "1970-01-01");
      
      console.log(`User: ${user.name}, fee: ${fee}, expiry: ${expiry.toISOString()}, lastPaid: ${lastPaid.toISOString()}`);
      console.log(`  expiry > now: ${expiry > now}`);
      
      if (expiry > now) {
        monthlyRevenue += fee;
        console.log(`  Added ${fee} to monthlyRevenue`);
      } else {
        outstanding += fee;
        console.log(`  Added ${fee} to outstanding`);
      }
      
      if (lastPaid.getFullYear() === now.getFullYear()) {
        yearlyRevenue += parseFloat(user.totalPaid || user.total_paid || 0);
      }
    });

    console.log("Final stats:", { monthlyRevenue, yearlyRevenue, outstanding });
    res.json({ monthlyRevenue, yearlyRevenue, outstanding });
    */
  } catch (error: any) {
    console.log("Stats error:", error);
    res.status(500).json({ error: error.message });
  }
});

app.get("/api/health", (req, res) => {
  res.json({ status: "ok", using: isSupabaseConfigured ? "supabase" : "local", time: new Date().toISOString() });
});

export default app;
