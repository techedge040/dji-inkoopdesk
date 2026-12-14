import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { dateLabel, euros, kindName, lineCents, totals, type Purchase, type Settings } from "./model";

export async function makePdf(document: Purchase, company: Settings) {
  const pdf = await PDFDocument.create();
  const normal = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const ink = rgb(.12, .13, .22);
  let page = pdf.addPage([595, 842]);
  let y = 790;
  function text(value: string, x: number, at: number, size = 11, strong = false) {
    const font = strong ? bold : normal;
    const safe = Array.from(value).map(char => {
      try { font.encodeText(char); return char; } catch { return "?"; }
    }).join("");
    page.drawText(safe, { x, y: at, size, font, color: ink });
  }
  function nextPage() { page = pdf.addPage([595, 842]); y = 790; }
  function row(value: string, x: number, width: number) {
    const characters = Math.max(12, Math.floor(width / 6));
    for (const paragraph of value.split("\n")) {
      for (let cursor = 0; cursor < paragraph.length; cursor += characters) {
        if (y < 65) nextPage();
        text(paragraph.slice(cursor, cursor + characters), x, y);
        y -= 16;
      }
    }
  }
  text(kindName[document.kind], 45, y, 26, true);
  text(document.number + "  ·  " + dateLabel(document.date), 45, y - 25);
  y -= 65;
  text("Leverancier", 45, y, 10, true);
  y -= 17;
  row([document.supplier.name, document.supplier.address, document.supplier.email].filter(Boolean).join("\n"), 45, 505);
  if (company.name || company.address || company.email) {
    y -= 13;
    text("Afzender", 45, y, 10, true);
    y -= 17;
    row([company.name, company.address, company.email].filter(Boolean).join("\n"), 45, 505);
  }
  function heading() {
    page.drawRectangle({ x: 45, y: y - 7, width: 505, height: 25, color: rgb(.93, .93, .98) });
    text("Product", 54, y, 10, true);
    text("Aantal", 278, y, 10, true);
    text("Prijs excl.", 330, y, 10, true);
    text("Btw", 426, y, 10, true);
    text("Bedrag excl.", 468, y, 10, true);
    y -= 29;
  }
  y -= 26;
  if (y < 105) nextPage();
  heading();
  for (const line of document.lines) {
    if (y < 90) { nextPage(); heading(); }
    text(String(line.qty), 278, y);
    text(euros(line.price), 330, y);
    text(line.tax + "%", 426, y);
    text(euros(lineCents(line) / 100), 468, y);
    row(line.name, 54, 212);
    y -= 9;
  }
  if (y < 150) nextPage();
  y -= 20;
  const total = totals(document.lines);
  for (const [label, amount] of [["Subtotaal", total.net], ["Btw", total.vat], ["Totaal", total.gross]] as const) {
    text(label, 365, y, 11, label === "Totaal");
    text(euros(amount), 468, y, 11, label === "Totaal");
    y -= 21;
  }
  if (document.note) {
    if (y < 90) nextPage();
    text("Opmerking", 45, y, 10, true);
    y -= 19;
    row(document.note, 45, 505);
  }
  return Buffer.from(await pdf.save());
}

export async function deliver(message: { to: string; subject: string; text: string; key: string; attachment?: { filename: string; content: string } }) {
  if (!process.env.RESEND_API_KEY || !process.env.MAIL_FROM) throw new Error("E-mail is nog niet geconfigureerd.");
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + process.env.RESEND_API_KEY, "Content-Type": "application/json",
      "Idempotency-Key": message.key,
    },
    body: JSON.stringify({
      from: process.env.MAIL_FROM, to: [message.to], subject: message.subject,
      text: message.text, attachments: message.attachment ? [message.attachment] : undefined,
    }),
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error("De e-mailprovider kon de verzending niet aannemen.");
}
