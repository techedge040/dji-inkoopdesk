export type Contact = { id: string; firstName: string; lastName: string; email: string; phone: string };
export type Party = { id: string; name: string; tradeName?: string; email: string; emails?: string[]; phone: string; address: string; postalCode?: string; city?: string; country?: string; visitAddress?: string; kvk?: string; vatNumber?: string; iban?: string; contacts?: Contact[]; archivedAt?: string };
export type Product = { id: string; name: string; sku: string; price: number; tax: number; image?: string; archivedAt?: string };
export type Line = { productId: string; name: string; price: number; tax: number; qty: number };
export type DocumentKind = "order" | "invoice";
export type Purchase = {
  id: string; number: string; kind: DocumentKind; supplierId: string;
  supplier: Party; date: string; note: string; lines: Line[]; sentAt?: string;
};
export type Settings = { name: string; email: string; address: string; logo?: string; socials?: { label: string; url: string }[]; orderSubject?: string; orderTemplate?: string; resetSubject?: string; resetTemplate?: string };
export type User = { id: string; name: string; email: string; role: "admin" | "member" };
export type Data = {
  customers: Party[]; suppliers: Party[]; products: Product[]; purchases: Purchase[]; settings: Settings; archived: { group: string; record: Party | Product | Purchase }[];
};

export const kindName = { order: "Inkooporder", invoice: "Inkoopfactuur" };
export const groups = {
  customers: { title: "Klanten", single: "Klant", description: "Beheer je klanten en hun contactgegevens." },
  suppliers: { title: "Leveranciers", single: "Leverancier", description: "Beheer de bedrijven waar je inkoopt." },
  products: { title: "Producten", single: "Product", description: "Beheer je productcatalogus en inkoopprijzen." },
  order: { title: "Inkooporders", single: "Inkooporder", description: "Maak en verstuur bestellingen naar je leveranciers." },
  invoice: { title: "Inkoopfacturen", single: "Inkoopfactuur", description: "Maak, bekijk en archiveer je inkoopfacturen." },
} as const;

export const euros = (amount: number) => new Intl.NumberFormat("nl-NL", { style: "currency", currency: "EUR" }).format(amount);
export const dateLabel = (date: string) => new Intl.DateTimeFormat("nl-NL", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(date));
export function today() {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Amsterdam" }).format(new Date());
}
export function lineCents(line: Line) {
  return Math.round(Math.round(line.price * 100) * line.qty);
}
export function totals(lines: Line[]) {
  const net = lines.reduce((sum, line) => sum + lineCents(line), 0);
  const vat = lines.reduce((sum, line) => sum + Math.round(lineCents(line) * line.tax / 100), 0);
  return { net: net / 100, vat: vat / 100, gross: (net + vat) / 100 };
}
