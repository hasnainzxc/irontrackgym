import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.SUPABASE_URL || "";
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || "";

const app = require('express')();

app.get('/stats', async (req, res) => {
  const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  
  try {
    const { data: users, error } = await supabase.from("users").select("*");
    if (error) throw error;

    const now = new Date();
    let monthlyRevenue = 0, yearlyRevenue = 0, outstanding = 0;

    users?.forEach((user) => {
      const fee = parseFloat(user.monthlyFee || 0);
      const lastPaid = new Date(user.lastPaymentDate || "1970-01-01");
      const expiry = new Date(user.subscriptionExpiry || "1970-01-01");
      
      if (expiry > now) monthlyRevenue += fee;
      else outstanding += fee;
      
      if (lastPaid.getFullYear() === now.getFullYear()) {
        yearlyRevenue += parseFloat(user.totalPaid || 0);
      }
    });

    res.json({ monthlyRevenue, yearlyRevenue, outstanding });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/users', async (req, res) => {
  const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  
  try {
    const { data, error } = await supabase.from("users").select("*").order("created_at", { ascending: false });
    if (error) throw error;
    
    const mapped = (data || []).map((user) => ({
      ...user,
      monthlyFee: user.monthlyFee ?? user.monthly_fee,
      admissionFee: user.admissionFee ?? user.admission_fee,
      lastPaymentDate: user.lastPaymentDate ?? user.last_payment_date,
      subscriptionExpiry: user.subscriptionExpiry ?? user.subscription_expiry,
      subscriptionDurationDays: user.subscriptionDurationDays ?? user.subscription_duration_days,
      totalPaid: user.totalPaid ?? user.total_paid,
    }));
    
    res.json(mapped);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/search', async (req, res) => {
  const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  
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
    
    res.json({
      ...data,
      monthlyFee: data.monthlyFee ?? data.monthly_fee,
      admissionFee: data.admissionFee ?? data.admission_fee,
      lastPaymentDate: data.lastPaymentDate ?? data.last_payment_date,
      subscriptionExpiry: data.subscriptionExpiry ?? data.subscription_expiry,
      subscriptionDurationDays: data.subscriptionDurationDays ?? data.subscription_duration_days,
      totalPaid: data.totalPaid ?? data.total_paid,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/login', (req, res) => {
  const { username, password } = req.body;
  const adminUser = (process.env.ADMIN_USERNAME || "admin").trim();
  const adminPass = (process.env.ADMIN_PASSWORD || "password123").trim();
  if (username === adminUser && password === adminPass) {
    return res.json({ success: true, token: "fake-jwt-token" });
  }
  return res.status(401).json({ error: "Invalid credentials" });
});

app.post('/admin/update', (req, res) => {
  res.json({ success: true, message: "Admin update not implemented in serverless" });
});

app.post('/admin/reset', (req, res) => {
  res.json({ success: true, message: "Password reset not implemented in serverless" });
});

app.get('/health', (req, res) => {
  res.json({ status: "ok", using: "supabase", time: new Date().toISOString() });
});

module.exports = app;
