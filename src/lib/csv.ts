/**
 * One CSV row. Text starting with = + - @ is prefixed with a quote, because a spreadsheet would
 * otherwise run it as a formula, and names come from people who sign up.
 */
export function csvRow(values: (string | number)[]): string {
  return values
    .map((value) => {
      const text = typeof value === "string" && /^[=+\-@\t\r]/.test(value) ? `'${value}` : String(value);
      return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
    })
    .join(",");
}
