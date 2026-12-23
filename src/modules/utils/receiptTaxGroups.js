// Both receipt preview and raw thermal printing use one row per GST rate.
export function receiptTaxGroups(gst) {
  const groups = new Map();
  for (const row of (Array.isArray(gst) ? gst : gst ? [gst] : []).filter(Boolean)) {
    const rate = Number(row.taxPercent ?? row.taxPercentage ?? 0);
    const current = groups.get(rate) || { taxPercent: rate, taxable: 0, sgst: 0, cgst: 0, taxValue: 0, totalGst: 0 };
    const tax = Number(row.taxValue ?? row.totalGst ?? row.gstAmount ?? 0);
    current.taxable += Number(row.taxable ?? row.taxableAmount ?? 0);
    current.sgst += Number(row.sgst ?? tax / 2); current.cgst += Number(row.cgst ?? tax / 2);
    current.taxValue += tax; current.totalGst += tax; groups.set(rate, current);
  }
  return [...groups.values()].sort((a, b) => a.taxPercent - b.taxPercent);
}
