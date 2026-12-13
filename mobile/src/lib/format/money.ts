/** Money is stored in paise (integers). Rupees use en-IN grouping; paise only when non-zero. */
export function inr(paise: number): string {
  const hasPaise = paise % 100 !== 0;
  return (
    "₹" +
    (paise / 100).toLocaleString("en-IN", {
      minimumFractionDigits: hasPaise ? 2 : 0,
      maximumFractionDigits: 2,
    })
  );
}

/** Prices are always shown before tax, for example "₹1,499 + GST". */
export function inrPlusGst(paise: number): string {
  return `${inr(paise)} + GST`;
}
