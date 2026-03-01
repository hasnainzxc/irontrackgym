import express from "express";
import { createClient } from "@supabase/supabase-js";
import fs from "fs";
import path from "path";

const app = express();
app.use(express.json());

// Get your Supabase credentials from Vercel Environment Variables
const SUPABASE_URL = process.env.SUPABASE_URL || "";
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || "";

// Check if Supabase is configured
const isSupabaseConfigured = !!(SUPABASE_URL && SUPABASE_ANON_KEY);

// Initialize Supabase client only if configured
let supabase: any = null;
if (isSupabaseConfigured) {
  supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
}

// Debug endpoint - v2
app.get("/api/debug-v2", (req, res) => {
  res.json({
    SUPABASE_URL: SUPABASE_URL ? "set" : "not set",
    SUPABASE_ANON_KEY: SUPABASE_ANON_KEY ? "set" : "not set",
    isSupabaseConfigured,
    supabase: supabase ? "initialized" : "null",
    time: new Date().toISOString()
  });
});

// Simple test endpoint
app.get("/api/test", (req, res) => {
  res.json({ test: "hello", time: new Date().toISOString() });
});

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
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
  
  // Hardcoded test response
  return res.json({ test: "stats-working", monthlyRevenue: 9999, yearlyRevenue: 9999, outstanding: 9999 });
  
  // Rest of the code is commented out for testing
  /*
  try {
    let users: any[] = [];
    
    console.log("Stats - isSupabaseConfigured:", isSupabaseConfigured, "supabase:", !!supabase);
    
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.from("users").select("*");
      console.log("Supabase result - users:", data?.length, "error:", error);
      if (error) {
        console.log("Error fetching users:", error);
        throw error;
      }
      users = data || [];
    } else {
      console.log("Using local storage");
      users = getUsersLocal();
    }

    const now = new Date();
    console.log("Processing", users.length, "users, now:", now.toISOString());
    
    let monthlyRevenue = 0, yearlyRevenue = 0, outstanding = 0;

    users.forEach((user: any) => {
      const fee = parseFloat(user.monthlyFee || user.monthly_fee || 0);
      const lastPaid = new Date(user.lastPaymentDate || user.last_payment_date || "1970-01-01");
      const expiry = new Date(user.subscriptionExpiry || user.subscription_expiry || "1970-01-01");
      
      console.log("User:", user.name, "fee:", fee, "expiry:", expiry.toISOString(), ">", now.toISOString(), "=", expiry > now);
      
      if (expiry > now) monthlyRevenue += fee;
      else outstanding += fee;
      
      if (lastPaid.getFullYear() === now.getFullYear()) {
        yearlyRevenue += parseFloat(user.totalPaid || user.total_paid || 0);
      }
    });

    console.log("Result:", { monthlyRevenue, yearlyRevenue, outstanding });
    res.json({ monthlyRevenue, yearlyRevenue, outstanding });
  } catch (error: any) {
    console.log("Stats error:", error);
    res.status(500).json({ error: error.message });
  }
  */
});

app.get("/api/health", (req, res) => {
  res.json({ 
    status: "ok", 
    using: (isSupabaseConfigured && supabase) ? "supabase" : "local", 
    supabaseConfigured: isSupabaseConfigured,
    supabaseClientReady: !!supabase,
    time: new Date().toISOString() 
  });
});

export default app;
