import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.SUPABASE_URL || "";
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || "";

export default async function handler(req, res) {
  const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  
  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    res.status(405).end(`Method ${req.method} Not Allowed`);
    return;
  }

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
}