import { AlertTriangle, CheckCircle2, ShieldAlert } from "lucide-react";

import type { RiskLevel } from "@/lib/risk";

// Labels, advice and colour for each risk level, shared by /result and the printed receipt.
export const RISK_INFO: Record<
  RiskLevel,
  { th: string; en: string; advice: string; tone: string; Icon: typeof CheckCircle2 }
> = {
  low: {
    th: "ความเสี่ยงต่ำ",
    en: "LOW RISK",
    advice: "เยี่ยมมาก! สุขภาพหลอดเลือดอยู่ในเกณฑ์ดี",
    tone: "bg-success",
    Icon: CheckCircle2,
  },
  medium: {
    th: "ความเสี่ยงปานกลาง",
    en: "MEDIUM RISK",
    advice: "แนะนำให้ตรวจซ้ำอีกครั้งเพื่อยืนยันผล",
    tone: "bg-warning",
    Icon: AlertTriangle,
  },
  high: {
    th: "ความเสี่ยงสูง",
    en: "HIGH RISK",
    advice: "แนะนำให้ไปพบแพทย์เพื่อตรวจวินิจฉัยเพิ่มเติม",
    tone: "bg-pulse",
    Icon: ShieldAlert,
  },
};

// Risk score as "32/100 (32%)"; the score is already on a 0–100 scale.
export function formatScore(score: number): string {
  const percent = Math.round((score / 100) * 100);
  return `${score}/100 (${percent}%)`;
}
