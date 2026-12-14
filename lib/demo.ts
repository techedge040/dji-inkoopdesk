import { type Data, type Party, today } from "./model";

function party(id: string, name: string, city: string): Party {
  return { id, name, email: "", phone: "", address: city };
}

export function demoData(): Data {
  const suppliers = [
    party("s1", "Studio Noord", "Amsterdam"),
    party("s2", "Vorm & Co.", "Utrecht"),
    party("s3", "Papierwaren.nl", "Rotterdam"),
    party("s4", "Werkplaats West", "Den Haag"),
    party("s5", "Bureau Basis", "Eindhoven"),
    party("s6", "Atlas Materialen", "Groningen"),
  ];
  const customers = [
    party("c1", "Bureau Bloom", "Amsterdam"), party("c2", "Atelier Kade", "Utrecht"),
    party("c3", "Stad & Stijl", "Rotterdam"), party("c4", "Studio Kleur", "Den Haag"),
    party("c5", "De Makers", "Leiden"), party("c6", "Kompas Creatief", "Zwolle"),
    party("c7", "Huis van Vorm", "Delft"), party("c8", "Lokaal Bureau", "Haarlem"),
  ];
  const products = [
    { id: "p1", name: "Bureaulamp Mat", sku: "PRD-001", price: 89.5, tax: 21 },
    { id: "p2", name: "Akoestisch paneel", sku: "PRD-002", price: 120, tax: 21 },
    { id: "p3", name: "Notitieboek A5", sku: "PRD-003", price: 9.5, tax: 21 },
    { id: "p4", name: "Kabelgoot zwart", sku: "PRD-004", price: 25, tax: 21 },
    { id: "p5", name: "Bureaustoel Linie", sku: "PRD-005", price: 245, tax: 21 },
    { id: "p6", name: "Ordner linnen", sku: "PRD-006", price: 12.5, tax: 21 },
    { id: "p7", name: "Desk organizer", sku: "PRD-007", price: 32, tax: 21 },
    { id: "p8", name: "Opbergbox XL", sku: "PRD-008", price: 18.5, tax: 21 },
    { id: "p9", name: "Whiteboard magnetisch", sku: "PRD-009", price: 180, tax: 21 },
    { id: "p10", name: "Monitorstandaard", sku: "PRD-010", price: 54, tax: 21 },
  ];
  const now = new Date(today() + "T12:00:00Z");
  const purchases = Array.from({ length: 19 }, (_, i) => {
    const date = new Date(now);
    if (i < 5) date.setUTCDate(Math.max(1, date.getUTCDate() - i * 2));
    else {
      date.setUTCDate(8 + i % 11);
      date.setUTCMonth(date.getUTCMonth() - (1 + Math.floor((i - 5) / 3)));
    }
    const kind = i % 3 === 1 ? "invoice" : "order";
    const product = products[i % products.length];
    const supplier = suppliers[i % suppliers.length];
    return {
      id: "d" + i, number: (kind === "order" ? "IO" : "IF") + "-" + date.getUTCFullYear() + "-" + String(24 - i).padStart(3, "0"),
      kind: kind as "order" | "invoice", supplierId: supplier.id, supplier,
      date: date.toISOString().slice(0, 10), note: "",
      lines: [{ productId: product.id, name: product.name, price: product.price, tax: product.tax, qty: [12, 8, 24, 16, 5][i % 5] }],
      sentAt: i % 3 !== 2 ? date.toISOString() : undefined,
    };
  });
  return { customers, suppliers, products, purchases, settings: { name: "Studio Inkoop", email: "", address: "" }, archived: [] };
}
