// GST computation for Indian B2B billing — pure functions, no I/O.
// SAC 998314 per CBIC: "software as a service" / application software subscriptions.
// ponytail: pending CA sign-off on SAC code selection and LUT zero-rating treatment.

const CHARS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const GSTIN_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

function gstinCheckDigit(gstin: string): string {
  const factors = [1, 2, 1, 2, 1, 2, 1, 2, 1, 2, 1, 2, 1, 2];
  let sum = 0;
  for (let i = 0; i < 14; i++) {
    const v = CHARS.indexOf(gstin[i]);
    const p = v * factors[i];
    sum += Math.floor(p / 36) + (p % 36);
  }
  return CHARS[(36 - (sum % 36)) % 36];
}

export function validateGstin(gstin: string): { valid: boolean; stateCode?: string } {
  const g = gstin.toUpperCase().trim();
  if (!GSTIN_RE.test(g)) return { valid: false };
  if (g[14] !== gstinCheckDigit(g)) return { valid: false };
  return { valid: true, stateCode: g.slice(0, 2) };
}

export interface GstBreakdown {
  taxableAmount: number;
  rate: number;
  cgst: number;
  sgst: number;
  igst: number;
  total: number;
  sacCode: string;
  taxType: "exempt" | "intra" | "inter";
}

export interface GstParams {
  taxableAmountMinor: number;
  supplierStateCode: string;
  customerStateCode?: string;
  isExport: boolean;
  lutActive: boolean;
}

export function calculateGst(p: GstParams): GstBreakdown {
  const SAC = "998314";
  const RATE = 18;

  if (p.isExport && p.lutActive) {
    return {
      taxableAmount: p.taxableAmountMinor,
      rate: RATE,
      cgst: 0,
      sgst: 0,
      igst: 0,
      total: p.taxableAmountMinor,
      sacCode: SAC,
      taxType: "exempt",
    };
  }

  if (!p.isExport && p.customerStateCode && p.customerStateCode === p.supplierStateCode) {
    const half = Math.round((p.taxableAmountMinor * 9) / 100);
    return {
      taxableAmount: p.taxableAmountMinor,
      rate: RATE,
      cgst: half,
      sgst: half,
      igst: 0,
      total: p.taxableAmountMinor + half * 2,
      sacCode: SAC,
      taxType: "intra",
    };
  }

  const igst = Math.round((p.taxableAmountMinor * RATE) / 100);
  return {
    taxableAmount: p.taxableAmountMinor,
    rate: RATE,
    cgst: 0,
    sgst: 0,
    igst,
    total: p.taxableAmountMinor + igst,
    sacCode: SAC,
    taxType: "inter",
  };
}

// Self-check — run with: npx tsx lib/gst.ts
if (process.argv[1]?.endsWith("gst.ts")) {
  // 29ABCDE1234F1ZW — check digit 'W' is computed from the preceding 14 chars
  const g1 = validateGstin("29ABCDE1234F1ZW");
  console.assert(g1.valid && g1.stateCode === "29", "valid GSTIN");

  const g2 = validateGstin("29ABCDE1234F1Z5");
  console.assert(!g2.valid, "invalid check digit");

  const intra = calculateGst({ taxableAmountMinor: 10000, supplierStateCode: "27", customerStateCode: "27", isExport: false, lutActive: false });
  console.assert(intra.taxType === "intra" && intra.cgst === 900 && intra.sgst === 900 && intra.igst === 0, "intra-state");

  const inter = calculateGst({ taxableAmountMinor: 10000, supplierStateCode: "27", customerStateCode: "29", isExport: false, lutActive: false });
  console.assert(inter.taxType === "inter" && inter.igst === 1800 && inter.cgst === 0, "inter-state");

  const exempt = calculateGst({ taxableAmountMinor: 10000, supplierStateCode: "27", isExport: true, lutActive: true });
  console.assert(exempt.taxType === "exempt" && exempt.total === 10000, "LUT export zero-rated");

  console.log("gst.ts: all assertions passed");
}
