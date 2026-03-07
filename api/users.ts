import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.SUPABASE_URL || "";
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || "";

export default async function handler(req, res) {
  const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  
  if (req.method === 'GET') {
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
  } else if (req.method === 'POST') {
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
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  } else {
    res.setHeader('Allow', ['GET', 'POST']);
    res.status(405).end(`Method ${req.method} Not Allowed`);
  }
}