"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import {
  ArrowDown, ArrowLeft, ArrowRight, ArrowUpRight, Box, CalendarDays, Check, ChevronDown,
  ChevronRight, ChevronsUpDown, CirclePlus, Download, FileText, LayoutGrid, Layers3, LogOut,
  Menu, Package, Plus, Printer, Search, Send, Settings2, ShoppingCart, Trash2, Truck, Users, X,
} from "lucide-react";
import { dateLabel, euros, groups, kindName, lineCents, today, totals, type Data, type DocumentKind, type Line, type Party, type Product, type Purchase, type Settings, type User } from "../lib/model";

type Group = keyof typeof groups;
type View = Group | "overview" | "settings" | "archive";
type Dialog = { kind: "record"; group: Group; id?: string } | { kind: "document"; id: string } | { kind: "send"; id: string } | { kind: "search" };
type RecordValue = Party | Product;
const nav = [
  { title: "WERKRUIMTE", links: [{ key: "overview", name: "Overzicht", icon: LayoutGrid }, { key: "archive", name: "Archief", icon: Layers3 }] },
  { title: "BEHEER", links: [{ key: "customers", name: "Klanten", icon: Users }, { key: "suppliers", name: "Leveranciers", icon: Truck }, { key: "products", name: "Producten", icon: Package }] },
  { title: "INKOOP", links: [{ key: "order", name: "Inkooporders", icon: ShoppingCart }, { key: "invoice", name: "Inkoopfacturen", icon: FileText }] },
] as const;
const isDoc = (group: Group): group is DocumentKind => group === "order" || group === "invoice";
const initial = (name: string) => name.split(/\s+/).slice(0, 2).map(part => part[0]).join("").toUpperCase();
const longDate = () => new Intl.DateTimeFormat("nl-NL", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Amsterdam" }).format(new Date());

async function api<T>(action: string, value?: unknown): Promise<T> {
  const response = await fetch("/api/" + action, value === undefined ? { cache: "no-store" } : {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(value),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "Er is iets misgegaan.");
  return result;
}

function Brand() {
  return <div className="brand">
    <Image className="brand-mark" src="/icon.svg" alt="" width={38} height={38} unoptimized />
    <span>Inkoop<span className="brand-secondary">desk</span>{" "}<small>by TechEdge040</small></span>
  </div>;
}

function Badge({ sentAt }: { sentAt?: string }) {
  return <span className={"badge " + (sentAt ? "sent" : "draft")}><span />{sentAt ? "Verzonden" : "Concept"}</span>;
}

export default function Desk() {
  const [user, setUser] = useState<User | null>(null);
  const [data, setData] = useState<Data | null>(null);
  const [loading, setLoading] = useState(true);
  const [startupError, setStartupError] = useState("");
  const [demo, setDemo] = useState(false);
  const [view, setView] = useState<View>("overview");
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [message, setMessage] = useState("");
  const [menu, setMenu] = useState<"new" | "profile" | null>(null);
  const [sidebar, setSidebar] = useState(false);
  const [reset, setReset] = useState("");
  const [sessionGeneration, setSessionGeneration] = useState(0);

  const refresh = useCallback(async () => {
    const next = await api<{ data: Data; demo: boolean }>("data");
    setData(next.data);
    setDemo(next.demo);
  }, []);

  useEffect(() => {
    let active = true;
    async function init() {
      const current = new URLSearchParams(location.search).get("reset") || "";
      setReset(current);
      try {
        const session = await api<{ user: User | null; demo: boolean }>("session");
        if (!active) return;
        setDemo(session.demo);
        const account = session.user || (session.demo && !current && !sessionStorage.getItem("desk-signed-out") ? (await api<{ user: User }>("demo", {})).user : null);
        if (!active) return;
        setUser(account);
        if (account) await refresh();
      } catch (error) {
        if (active) setStartupError((error as Error).message);
      } finally {
        if (active) setLoading(false);
      }
    }
    void init();
    return () => { active = false; };
  }, [refresh, sessionGeneration]);

  useEffect(() => {
    function keyboard(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k" && user && !reset) {
        event.preventDefault();
        setDialog({ kind: "search" });
      }
      if (event.key === "Escape") { setMenu(null); setSidebar(false); }
    }
    window.addEventListener("keydown", keyboard);
    return () => window.removeEventListener("keydown", keyboard);
  }, [user, reset]);

  useEffect(() => {
    if (!message) return;
    const timeout = setTimeout(() => setMessage(""), 3800);
    return () => clearTimeout(timeout);
  }, [message]);

  const go = (next: View) => { setView(next); setMenu(null); setSidebar(false); };
  const create = (group: Group) => { setDialog({ kind: "record", group }); setMenu(null); };
  const open = (id: string) => setDialog({ kind: "document", id });

  async function logout() {
    try {
      await api("logout", {});
      sessionStorage.setItem("desk-signed-out", "1");
      setUser(null); setData(null); setDialog(null); go("overview");
    } catch (error) { setMessage((error as Error).message); }
  }

  if (loading) return <div className="loading-screen"><Brand /><p>Werkruimte laden…</p></div>;
  if (startupError) return <div className="loading-screen"><Brand /><p role="alert">{startupError}</p><button className="primary" onClick={() => { setStartupError(""); setLoading(true); setSessionGeneration(n => n + 1); }}>Opnieuw proberen</button></div>;
  if (!user || reset) return <Auth demo={demo} reset={reset} clearReset={signedOut => { history.replaceState(null, "", "/"); setReset(""); if (signedOut) { setUser(null); setData(null); } }} onLogin={async account => {
    if (!account) throw new Error("Inloggen is mislukt.");
    await refresh();
    sessionStorage.removeItem("desk-signed-out");
    setUser(account);
  }} />;
  if (!data) return <div className="loading-screen"><Brand /><p>Werkruimte laden…</p></div>;
  const title = view === "overview" ? "Overzicht" : view === "settings" ? "Instellingen" : view === "archive" ? "Archief" : groups[view].title;
  const activePurchase = dialog && "id" in dialog ? data.purchases.find(item => item.id === dialog.id) : undefined;

  return <div className="workspace">
    {sidebar && <button className="side-overlay" aria-label="Navigatie sluiten" onClick={() => setSidebar(false)} />}
    <aside className={"sidebar " + (sidebar ? "sidebar-open" : "")}>
      <button className="brand-button" onClick={() => go("overview")}><Brand /></button>
      <nav aria-label="Hoofdnavigatie">
        {nav.map(group => <section className="nav-section" key={group.title}>
          <div className="nav-title">{group.title}</div>
          {group.links.map(({ key, name, icon: Icon }) => <button key={key} className={"nav-link " + (view === key ? "selected" : "")} aria-current={view === key ? "page" : undefined} onClick={() => go(key)}><Icon size={18} /><span>{name}</span>{view === key && <span className="nav-dot" />}</button>)}
        </section>)}
      </nav>
      <div className="sidebar-bottom">
        <button className={"nav-link " + (view === "settings" ? "selected" : "")} onClick={() => go("settings")}><Settings2 size={18} /> Instellingen</button>
        <div className="sidebar-rule" />
        <div className="menu-anchor">
          <button className="account" aria-expanded={menu === "profile"} onClick={() => setMenu(menu === "profile" ? null : "profile")}>
            <span className="avatar">{initial(user.name)}</span><span className="account-name">{user.name}<small>{user.role === "admin" ? "Beheerder" : "Medewerker"}</small></span><ChevronsUpDown size={15} />
          </button>
          {menu === "profile" && <div className="dropdown profile-dropdown"><button onClick={logout}><LogOut size={16} /> Uitloggen</button></div>}
        </div>
      </div>
    </aside>
    <div className="main-shell">
      <header className="topbar">
        <div className="breadcrumbs"><button className="icon-btn mobile-menu" aria-label="Menu openen" onClick={() => setSidebar(true)}><Menu size={21} /></button><span>Werkruimte</span><ChevronRight size={14} /><strong>{title}</strong></div>
        <div className="top-actions">
          <button className="search-trigger" onClick={() => setDialog({ kind: "search" })}><Search size={16} /><span>Zoeken</span><kbd>⌘ K</kbd></button>
          <div className="menu-anchor">
            <button className="primary top-new" aria-expanded={menu === "new"} onClick={() => setMenu(menu === "new" ? null : "new")}><Plus size={17} /> Nieuw <ChevronDown size={15} /></button>
            {menu === "new" && <div className="dropdown new-dropdown">
              {([["order", ShoppingCart], ["invoice", FileText], ["customers", Users], ["suppliers", Truck], ["products", Package]] as const).map(([group, Icon]) => <button key={group} onClick={() => create(group)}><Icon size={17} /> {groups[group].single}</button>)}
            </div>}
          </div>
        </div>
      </header>
      <main className="content">
        {view === "overview" && <Overview data={data} go={go} create={create} open={open} />}
        {view !== "overview" && view !== "settings" && view !== "archive" && <Directory key={view} group={view} data={data} create={create} open={open} edit={(group, id) => setDialog({ kind: "record", group, id })} />}
        {view === "settings" && <SettingsPage user={user} settings={data.settings} refresh={refresh} notify={setMessage} />}
        {view === "archive" && <ArchivePage items={data.archived} refresh={refresh} notify={setMessage} />}
      </main>
      <footer className="app-footer">Inkoopdesk by <strong>TechEdge040</strong></footer>
    </div>
    {dialog && <Modal onClose={() => setDialog(null)} wide={dialog.kind === "document" || (dialog.kind === "record" && isDoc(dialog.group))}>
      {dialog.kind === "search" && <GlobalSearch data={data} choose={(group, id) => { go(group); if (isDoc(group)) open(id); else setDialog({ kind: "record", group, id }); }} />}
      {dialog.kind === "record" && (isDoc(dialog.group)
        ? <PurchaseForm key={dialog.id || dialog.group} kind={dialog.group} data={data} purchase={activePurchase} saved={async id => { await refresh(); open(id); setMessage("Document opgeslagen."); }} close={() => setDialog(null)} />
        : <RecordForm key={dialog.id || dialog.group} group={dialog.group} record={data[dialog.group].find(record => record.id === dialog.id)} close={() => setDialog(null)} done={async (message) => { await refresh(); setDialog(null); setMessage(message); }} />)}
      {dialog.kind === "document" && activePurchase && <DocumentView purchase={activePurchase} settings={data.settings} edit={() => setDialog({ kind: "record", group: activePurchase.kind, id: activePurchase.id })} send={() => setDialog({ kind: "send", id: activePurchase.id })} done={async () => { await refresh(); setDialog(null); setMessage("Document verwijderd."); }} />}
      {dialog.kind === "send" && activePurchase && <SendForm purchase={activePurchase} demo={demo} back={() => open(activePurchase.id)} done={async () => { await refresh(); open(activePurchase.id); setMessage(demo ? "Verzending gesimuleerd." : "Document verzonden."); }} />}
    </Modal>}
    {message && <div className="toast" role="status"><Check size={18} />{message}<button className="icon-btn" onClick={() => setMessage("")} aria-label="Melding sluiten"><X size={16} /></button></div>}
  </div>;
}

function Overview({ data, go, create, open }: { data: Data; go: (view: View) => void; create: (group: Group) => void; open: (id: string) => void }) {
  const metrics = [
    { label: "Klanten", value: data.customers.length, icon: Users, tone: "slate", view: "customers" },
    { label: "Leveranciers", value: data.suppliers.length, icon: Truck, tone: "gold", view: "suppliers" },
    { label: "Producten", value: data.products.length, icon: Package, tone: "green", view: "products" },
    { label: "Inkooporders", value: data.purchases.filter(p => p.kind === "order").length, icon: ShoppingCart, tone: "slate", view: "order" },
  ] as const;
  const quick = [
    { label: "Nieuwe inkooporder", description: "Bestel bij een leverancier", icon: ShoppingCart, tone: "slate", group: "order" },
    { label: "Nieuwe inkoopfactuur", description: "Registreer een factuur", icon: FileText, tone: "gold", group: "invoice" },
    { label: "Klant toevoegen", description: "Maak een nieuwe klant aan", icon: Users, tone: "green", group: "customers" },
  ] as const;
  return <>
    <div className="page-heading overview-heading">
      <div><h1>Overzicht</h1><p>Je relaties, producten en inkopen op één plek.</p></div>
      <div className="date-pill"><CalendarDays size={16} /><span>{longDate()}</span></div>
    </div>
    <section className="hero">
      <div className="hero-copy"><h2>Alles voor je inkoop.</h2><p>Maak inkooporders en facturen, en beheer je relaties vanuit één werkruimte.</p><button className="primary" onClick={() => create("order")}><Plus size={16} /> Nieuwe inkooporder</button></div>
      <div className="hero-art" aria-hidden="true"><div className="orbit orbit-one" /><div className="orbit orbit-two" /><div className="orbit orbit-three" /><div className="art-tile tile-file"><FileText size={32} strokeWidth={1.4} /></div><div className="art-tile tile-box"><Box size={66} strokeWidth={1.35} /></div><div className="art-tile tile-check"><Check size={27} strokeWidth={2.1} /></div><i className="spark spark-one" /><i className="spark spark-two" /><i className="spark spark-three" /></div>
    </section>
    <div className="metrics">
      {metrics.map(({ label, value, icon: Icon, tone, view }) => <button className="metric card" key={label} onClick={() => go(view)}>
        <span className={"tile-icon " + tone}><Icon size={20} /></span><ArrowUpRight className="metric-arrow" size={17} /><span className="metric-label">{label}</span><strong>{value}</strong>
      </button>)}
    </div>
    <div className="dashboard-grid">
      <ActivityChart purchases={data.purchases} />
      <section className="card quick-card"><div className="section-title"><h2>Snelle acties</h2><p>Direct aan de slag</p></div>
        <div className="quick-list">{quick.map(({ label, description, icon: Icon, tone, group }) => <button className="quick-link" key={group} onClick={() => create(group)}><span className={"tile-icon " + tone}><Icon size={18} /></span><span><strong>{label}</strong><small>{description}</small></span><ChevronRight size={17} className="quick-arrow" /></button>)}</div>
      </section>
    </div>
    <section className="card recent-card">
      <div className="section-title recent-title"><div><h2>Recente documenten</h2><p>Je laatst aangemaakte inkoopdocumenten.</p></div><button className="secondary small" onClick={() => go("order")}>Alle inkooporders <ArrowRight size={16} /></button></div>
      <DocumentTable documents={data.purchases.slice(0, 5)} open={open} />
    </section>
  </>;
}

function ActivityChart({ purchases }: { purchases: Purchase[] }) {
  const [period, setPeriod] = useState(6);
  const months = Array.from({ length: period }, (_, i) => {
    const value = new Date(today() + "T12:00:00Z");
    value.setUTCDate(1);
    value.setUTCMonth(value.getUTCMonth() - period + i + 1);
    const key = value.toISOString().slice(0, 7);
    return { key, name: new Intl.DateTimeFormat("nl-NL", { month: "short", timeZone: "UTC" }).format(value).replace(".", ""), amount: purchases.filter(p => p.date.startsWith(key)).reduce((sum, p) => sum + totals(p.lines).net, 0) };
  });
  const highest = Math.max(1000, ...months.map(month => month.amount));
  const unit = 10 ** Math.floor(Math.log10(highest)) / 2;
  const ceiling = Math.ceil(highest / (4 * unit)) * 4 * unit;
  return <section className="card chart-card">
    <div className="section-title chart-title"><div><h2>Inkoopactiviteit</h2><p>Order- en factuurbedragen per maand, excl. btw</p></div><select className="period" aria-label="Periode" value={period} onChange={event => setPeriod(Number(event.target.value))}><option value={6}>6 maanden</option><option value={3}>3 maanden</option></select></div>
    <div className="chart" role="img" aria-label={months.map(m => m.name + " " + euros(m.amount)).join(", ")}>
      <div className="axis">{[4, 3, 2, 1, 0].map(mark => <span key={mark}>{mark ? "€ " + new Intl.NumberFormat("nl-NL", { notation: "compact", maximumFractionDigits: 1 }).format(ceiling * mark / 4) : "€ 0"}</span>)}</div>
      <div className="plot"><div className="grid-lines"><i /><i /><i /><i /><i /></div><div className="bars">
        {months.map((month, i) => <div className="bar-col" key={month.key}><div className={"bar " + (i === months.length - 1 ? "bar-current" : "")} style={{ height: Math.max(1, month.amount / ceiling * 100) + "%" }} title={month.name + " · " + euros(month.amount)} /><span>{month.name}</span></div>)}
      </div></div>
    </div>
  </section>;
}

function DocumentTable({ documents, open }: { documents: Purchase[]; open: (id: string) => void }) {
  if (!documents.length) return <div className="empty"><FileText size={26} /><strong>Geen documenten gevonden</strong><p>Nieuwe inkoopdocumenten verschijnen hier.</p></div>;
  return <div className="table-scroll"><table><thead><tr><th>Document <ArrowDown size={13} /></th><th>Leverancier</th><th>Datum</th><th>Status</th><th className="numeric">Bedrag incl. btw</th><th aria-label="Openen" /></tr></thead><tbody>
    {documents.map(p => <tr key={p.id}><td><button className="table-document" onClick={() => open(p.id)}><span className={"tile-icon " + (p.kind === "order" ? "slate" : "gold")}>{p.kind === "order" ? <ShoppingCart size={16} /> : <FileText size={16} />}</span><span><strong>{p.number}</strong><small>{kindName[p.kind]}</small></span></button></td><td>{p.supplier.name}</td><td>{dateLabel(p.date)}</td><td><Badge sentAt={p.sentAt} /></td><td className="numeric amount">{euros(totals(p.lines).gross)}</td><td><button className="icon-btn" aria-label={p.number + " openen"} onClick={() => open(p.id)}><ChevronRight size={17} /></button></td></tr>)}
  </tbody></table></div>;
}

function Directory({ group, data, create, open, edit }: { group: Group; data: Data; create: (group: Group) => void; open: (id: string) => void; edit: (group: Group, id: string) => void }) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const search = query.trim().toLocaleLowerCase("nl");
  const matches = (...values: string[]) => values.join(" ").toLocaleLowerCase("nl").includes(search);
  const documents = isDoc(group) ? data.purchases.filter(p => p.kind === group && matches(p.number, p.supplier.name) && (status === "all" || !!p.sentAt === (status === "sent"))) : [];
  const records = !isDoc(group) ? data[group].filter(record => "sku" in record ? matches(record.name, record.sku) : matches(record.name, record.email, record.address)) : [];
  const itemCount = isDoc(group) ? documents.length : records.length;
  const button = ({ customers: "Klant toevoegen", suppliers: "Leverancier toevoegen", products: "Product toevoegen", order: "Nieuwe inkooporder", invoice: "Nieuwe inkoopfactuur" })[group];
  return <>
    <div className="page-heading"><div><h1>{groups[group].title}</h1><p>{groups[group].description}</p></div><button className="primary" onClick={() => create(group)}><Plus size={18} /> {button}</button></div>
    <section className="card directory-card">
      <div className="table-controls"><label className="filter-search"><Search size={17} /><input placeholder={groups[group].title + " zoeken…"} aria-label={groups[group].title + " zoeken"} value={query} onChange={event => setQuery(event.target.value)} /></label>
        {isDoc(group) && <select className="period" aria-label="Status" value={status} onChange={event => setStatus(event.target.value)}><option value="all">Alle statussen</option><option value="concept">Concept</option><option value="sent">Verzonden</option></select>}
      </div>
      {isDoc(group) ? <DocumentTable documents={documents} open={open} /> : records.length ? <div className="table-scroll"><table><thead><tr><th>Naam</th>{group === "products" ? <><th>Artikelnummer</th><th>Inkoopprijs excl.</th><th>Btw</th></> : <><th>E-mailadres</th><th>Telefoon</th><th>Adres</th></>}<th aria-label="Bewerken" /></tr></thead><tbody>
        {records.map(record => <tr key={record.id}><td><button className="table-document" onClick={() => edit(group, record.id)}><span className="tile-icon slate">{group === "products" ? <Package size={17} /> : group === "customers" ? <Users size={17} /> : <Truck size={17} />}</span><strong>{record.name}</strong></button></td>{"sku" in record ? <><td>{record.sku || "—"}</td><td>{euros(record.price)}</td><td>{record.tax}%</td></> : <><td>{record.email || "—"}</td><td>{record.phone || "—"}</td><td>{record.address || "—"}</td></>}<td><button className="icon-btn" onClick={() => edit(group, record.id)} aria-label={record.name + " bewerken"}><ChevronRight size={17} /></button></td></tr>)}
      </tbody></table></div> : <div className="empty"><Package size={26} /><strong>Geen resultaten</strong><p>{query ? "Probeer een andere zoekterm." : "Voeg een item toe om te beginnen."}</p></div>}
      <div className="table-footer">{itemCount} {itemCount === 1 ? "resultaat" : "resultaten"}</div>
    </section>
  </>;
}

function Modal({ children, onClose, wide }: { children: ReactNode; onClose: () => void; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = ref.current;
    element?.showModal();
    return () => { if (element?.open) element.close(); };
  }, []);
  return <dialog ref={ref} aria-label="Inkoopdesk" className={"modal " + (wide ? "modal-wide" : "")} onCancel={event => { event.preventDefault(); onClose(); }} onClick={event => { if (event.target === event.currentTarget) { const rect = event.currentTarget.getBoundingClientRect(); if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) onClose(); } }}>
    <button className="icon-btn modal-close" type="button" aria-label="Sluiten" onClick={onClose}><X size={21} /></button>{children}
  </dialog>;
}

function GlobalSearch({ data, choose }: { data: Data; choose: (group: Group, id: string) => void }) {
  const [query, setQuery] = useState("");
  const entries = [
    ...data.purchases.map(p => ({ group: p.kind, id: p.id, name: p.number, info: p.supplier.name })),
    ...(["customers", "suppliers", "products"] as const).flatMap(group => data[group].map(row => ({ group, id: row.id, name: row.name, info: groups[group].single }))),
  ];
  const filtered = query.trim() ? entries.filter(entry => (entry.name + " " + entry.info).toLowerCase().includes(query.trim().toLowerCase())).slice(0, 12) : [];
  return <div className="modal-body"><h2>Zoeken</h2><label className="filter-search global-search"><Search size={18} /><input autoFocus aria-label="Zoek in de werkruimte" placeholder="Zoek op naam of documentnummer" value={query} onChange={event => setQuery(event.target.value)} /></label>{filtered.map(entry => <button key={entry.group + entry.id} className="search-result" onClick={() => choose(entry.group, entry.id)}><span><strong>{entry.name}</strong><small>{entry.info}</small></span><ChevronRight size={17} /></button>)}{query && !filtered.length && <p className="muted">Geen resultaten gevonden.</p>}</div>;
}

function Auth({ demo, reset, clearReset, onLogin }: { demo: boolean; reset: string; clearReset: (signedOut?: boolean) => void; onLogin: (user: User) => Promise<void> }) {
  const [forgot, setForgot] = useState(false);
  const [info, setInfo] = useState("");
  const [link, setLink] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    setBusy(true); setError(""); setInfo(""); setLink("");
    try {
      if (reset) {
        if (values.get("password") !== values.get("confirm")) throw new Error("De wachtwoorden komen niet overeen.");
        await api("reset", { token: reset, password: values.get("password") });
        clearReset(true); setForgot(false); setInfo("Je wachtwoord is ingesteld. Je kunt nu inloggen.");
      } else if (forgot) {
        const result = await api<{ link?: string }>("forgot", { email: values.get("email") });
        setInfo("Als het adres bij een account hoort, ontvang je een herstellink.");
        setLink(result.link || "");
      } else {
        const { user } = await api<{ user: User }>("login", { email: values.get("email"), password: values.get("password") });
        await onLogin(user);
      }
    } catch (failure) { setError((failure as Error).message); } finally { setBusy(false); }
  }
  async function enterDemo() {
    setBusy(true); setError("");
    try { await onLogin((await api<{ user: User }>("demo", {})).user); }
    catch (failure) { setError((failure as Error).message); } finally { setBusy(false); }
  }
  return <main className="auth-page"><div className="auth-box"><Brand /><h1>{reset ? "Wachtwoord instellen" : forgot ? "Wachtwoord vergeten?" : "Welkom terug"}</h1>
    <p>{reset ? "Kies een nieuw wachtwoord voor je account." : forgot ? "Vul je e-mailadres in om een herstellink aan te vragen." : "Log in bij je Inkoopdesk-werkruimte."}</p>
    <form className="stack" onSubmit={submit}>
      {!reset && <label>E-mailadres<input type="email" name="email" autoComplete="email" placeholder="naam@bedrijf.nl" required /></label>}
      {!forgot && <label>{reset ? "Nieuw wachtwoord" : "Wachtwoord"}<input name="password" type="password" autoComplete={reset ? "new-password" : "current-password"} minLength={reset ? 12 : 1} maxLength={128} required /></label>}
      {reset && <label>Herhaal wachtwoord<input name="confirm" type="password" autoComplete="new-password" minLength={12} maxLength={128} required /></label>}
      {error && <p role="alert" className="form-error">{error}</p>}{info && <p role="status" className="form-info">{info}</p>}{link && <a className="text-button" href={link}>Open de demo-herstellink</a>}
      <button className="primary full" disabled={busy}>{reset ? "Wachtwoord opslaan" : forgot ? "Herstellink aanvragen" : "Inloggen"} <ArrowRight size={17} /></button>
    </form>
    <button className="text-button auth-switch" onClick={() => { if (reset) clearReset(); setForgot(!reset && !forgot); setError(""); setInfo(""); setLink(""); }}>{forgot || reset ? "Terug naar inloggen" : "Wachtwoord vergeten?"}</button>
    {demo && !forgot && !reset && <button className="secondary full" onClick={enterDemo} disabled={busy}>Probeer de demo</button>}
  </div></main>;
}

function RecordForm({ group, record, close, done }: { group: Exclude<Group, DocumentKind>; record?: RecordValue; close: () => void; done: (message: string) => Promise<void> }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [contacts, setContacts] = useState<import("../lib/model").Contact[]>(record && "contacts" in record ? record.contacts || [] : []);
  const [image, setImage] = useState(record && "sku" in record ? record.image || "" : "");
  const selectedProduct = record && "sku" in record ? record : undefined;
  const selectedParty = record && "email" in record ? record : undefined;
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true); setError("");
    try {
      const value = group === "products" ? { ...values, image, price: Number(values.price), tax: Number(values.tax) } : { ...values, contacts };
      await api("save", { group, id: record?.id, value });
      await done("Gegevens opgeslagen.");
    } catch (failure) { setError((failure as Error).message); } finally { setBusy(false); }
  }
  async function archive() {
    if (!record || !confirm(record.name + " archiveren? Je kunt dit later herstellen.")) return;
    setBusy(true); setError("");
    try { await api("delete", { group, id: record.id }); await done("Item gearchiveerd."); }
    catch (failure) { setError((failure as Error).message); } finally { setBusy(false); }
  }
  return <form className="modal-body stack" onSubmit={save}><div className="form-heading"><h2>{groups[group].single} {record ? "bewerken" : "toevoegen"}</h2><p>{groups[group].description}</p></div>
    <label>{group === "products" ? "Productnaam" : "Bedrijfsnaam"}<input name="name" defaultValue={record?.name} required maxLength={160} /></label>
    {group === "products" ? <><label>Artikelnummer<input name="sku" defaultValue={selectedProduct?.sku} maxLength={80} /></label><div className="form-grid"><label>Inkoopprijs excl. btw (€)<input name="price" type="number" step=".01" min={0} defaultValue={selectedProduct?.price} required /></label><label>Btw (%)<input name="tax" type="number" step=".01" min={0} max={100} defaultValue={selectedProduct?.tax ?? 21} required /></label></div><label>Productafbeelding<input type="file" accept="image/png,image/jpeg,image/webp" onChange={async event => { const file=event.target.files?.[0]; if (!file) return; if (file.size>1_400_000) { setError("Kies een afbeelding kleiner dan 1,4 MB."); return; } setImage(await new Promise<string>(resolve=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.readAsDataURL(file);})); }} /></label>{image && <div className="image-preview"><img src={image} alt="Productvoorbeeld" /><button type="button" className="secondary" onClick={()=>setImage("")}>Afbeelding verwijderen</button></div>}</> : <>
      <label>Handelsnaam<input name="tradeName" defaultValue={selectedParty?.tradeName} /></label>
      <div className="form-grid"><label>Algemeen e-mailadres<input type="email" name="email" defaultValue={selectedParty?.email} /></label><label>Telefoonnummer<input type="tel" name="phone" defaultValue={selectedParty?.phone} /></label></div>
      <div className="form-grid"><label>KvK-nummer<input name="kvk" defaultValue={selectedParty?.kvk} /></label><label>Btw-nummer<input name="vatNumber" defaultValue={selectedParty?.vatNumber} /></label></div>
      <label>IBAN<input name="iban" defaultValue={selectedParty?.iban} autoCapitalize="characters" /></label>
      <label>Factuuradres<textarea name="address" defaultValue={selectedParty?.address} rows={2} /></label>
      <div className="form-grid"><label>Postcode<input name="postalCode" defaultValue={selectedParty?.postalCode} /></label><label>Plaats<input name="city" defaultValue={selectedParty?.city} /></label></div>
      <div className="form-grid"><label>Land<input name="country" defaultValue={selectedParty?.country || "Nederland"} /></label><label>Bezoekadres<input name="visitAddress" defaultValue={selectedParty?.visitAddress} /></label></div>
      <div className="form-heading"><h3>Contactpersonen</h3><p>Beheer contactpersonen van dit bedrijf.</p></div>
      {contacts.map((contact,index)=><div className="form-grid contact-row" key={contact.id}><label>Voornaam<input value={contact.firstName} onChange={e=>setContacts(cs=>cs.map((c,i)=>i===index?{...c,firstName:e.target.value}:c))}/></label><label>Achternaam<input value={contact.lastName} onChange={e=>setContacts(cs=>cs.map((c,i)=>i===index?{...c,lastName:e.target.value}:c))}/></label><label>Persoonlijk e-mailadres<input type="email" value={contact.email} onChange={e=>setContacts(cs=>cs.map((c,i)=>i===index?{...c,email:e.target.value}:c))}/></label><label>Telefoonnummer<input value={contact.phone} onChange={e=>setContacts(cs=>cs.map((c,i)=>i===index?{...c,phone:e.target.value}:c))}/></label><button type="button" className="danger ghost" onClick={()=>setContacts(cs=>cs.filter((_,i)=>i!==index))}>Contactpersoon verwijderen</button></div>)}
      <button type="button" className="text-button" onClick={()=>setContacts(cs=>[...cs,{id:crypto.randomUUID(),firstName:"",lastName:"",email:"",phone:""}])}>+ Contactpersoon toevoegen</button>
    </>}
    {error && <p className="form-error" role="alert">{error}</p>}
    <div className="form-actions">{record && <button className="danger ghost" type="button" onClick={archive} disabled={busy}><Trash2 size={16} /> Archiveren</button>}<span className="spacer" /><button className="secondary" type="button" onClick={close}>Annuleren</button><button className="primary" disabled={busy}>Opslaan</button></div>
  </form>;
}

const emptyLine = (): Line => ({ productId: "", name: "", qty: 1, price: 0, tax: 21 });

function PurchaseForm({ kind, data, purchase, saved, close }: { kind: DocumentKind; data: Data; purchase?: Purchase; saved: (id: string) => Promise<void>; close: () => void }) {
  const [lines, setLines] = useState<Line[]>(purchase?.lines ?? [emptyLine()]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const sum = totals(lines);
  const suppliers = purchase && !data.suppliers.some(s => s.id === purchase.supplierId) ? [...data.suppliers, purchase.supplier] : data.suppliers;
  function change(index: number, patch: Partial<Line>) { setLines(current => current.map((line, i) => i === index ? { ...line, ...patch } : line)); }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true); setError("");
    try { const { id } = await api<{ id: string }>("save", { group: "purchases", id: purchase?.id, value: { ...values, kind, lines } }); await saved(id); }
    catch (failure) { setError((failure as Error).message); } finally { setBusy(false); }
  }
  return <form className="modal-body stack" onSubmit={save}>
    <div className="form-heading"><h2>{purchase ? purchase.number + " bewerken" : kind === "order" ? "Nieuwe inkooporder" : "Nieuwe inkoopfactuur"}</h2><p>Kies een leverancier en voeg producten toe.</p></div>
    <div className="form-grid"><label>Leverancier<select name="supplierId" defaultValue={purchase?.supplierId || ""} required><option value="" disabled>Kies een leverancier</option>{suppliers.map(supplier => <option value={supplier.id} key={supplier.id}>{supplier.name}</option>)}</select></label><label>Datum<input name="date" type="date" defaultValue={purchase?.date || today()} required /></label></div>
    {(!suppliers.length || !data.products.length) && <p className="form-info">Voeg eerst een leverancier en ten minste één product toe via het menu Beheer.</p>}
    <div className="line-list">{lines.map((line, i) => <div className="line-editor" key={i}>
      <label>Product<select value={line.productId} onChange={event => { const p = data.products.find(record => record.id === event.target.value); if (p) change(i, { productId: p.id, price: p.price, tax: p.tax, name: p.name }); }} required><option value="" disabled>Kies een product</option>{line.productId && !data.products.some(p => p.id === line.productId) && <option value={line.productId}>{line.name}</option>}{data.products.map(p => <option value={p.id} key={p.id}>{p.name}</option>)}</select></label>
      <label>Aantal<input type="number" min=".001" step=".001" max={100000} value={line.qty || ""} onChange={event => change(i, { qty: Number(event.target.value) })} required /></label>
      <label>Prijs excl. (€)<input type="number" min={0} step=".01" value={line.price} onChange={event => change(i, { price: Number(event.target.value) })} required /></label>
      <label>Btw (%)<input type="number" min={0} max={100} step=".01" value={line.tax} onChange={event => change(i, { tax: Number(event.target.value) })} required /></label>
      <button className="icon-btn" type="button" disabled={lines.length === 1} aria-label={"Productregel " + (i + 1) + " verwijderen"} onClick={() => setLines(previous => previous.filter((_, index) => i !== index))}><Trash2 size={17} /></button>
    </div>)}</div>
    <button type="button" className="text-button add-line" onClick={() => setLines(current => [...current, emptyLine()])} disabled={lines.length >= 100}><CirclePlus size={17} /> Productregel toevoegen</button>
    <label>Opmerking <textarea name="note" rows={2} defaultValue={purchase?.note} maxLength={2000} /></label>
    <Totals value={sum} />
    {error && <p className="form-error" role="alert">{error}</p>}
    <div className="form-actions"><span className="spacer" /><button type="button" className="secondary" onClick={close}>Annuleren</button><button className="primary" disabled={busy}>Opslaan</button></div>
  </form>;
}

function Totals({ value }: { value: ReturnType<typeof totals> }) {
  return <dl className="totals"><div><dt>Subtotaal</dt><dd>{euros(value.net)}</dd></div><div><dt>Btw</dt><dd>{euros(value.vat)}</dd></div><div><dt>Totaal</dt><dd>{euros(value.gross)}</dd></div></dl>;
}

function DocumentView({ purchase, settings, edit, send, done }: { purchase: Purchase; settings: Settings; edit: () => void; send: () => void; done: () => Promise<void> }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function remove() {
    if (!confirm(purchase.number + " verwijderen?")) return;
    setBusy(true);
    try { await api("delete", { group: "purchases", id: purchase.id }); await done(); }
    catch (failure) { setError((failure as Error).message); } finally { setBusy(false); }
  }
  return <div className="modal-body document-body">
    <article className="print-document">
      <div className="document-heading"><div><p>{kindName[purchase.kind]}</p><h2>{purchase.number}</h2><p>{dateLabel(purchase.date)}</p></div><Badge sentAt={purchase.sentAt} /></div>
      <div className="document-parties"><div><strong>Leverancier</strong><div>{purchase.supplier.name}</div><div>{purchase.supplier.address}</div><div>{purchase.supplier.email}</div></div>{settings.name && <div><strong>Afzender</strong><div>{settings.name}</div><div>{settings.address}</div><div>{settings.email}</div></div>}</div>
      <div className="table-scroll"><table><thead><tr><th>Product</th><th>Aantal</th><th>Prijs excl.</th><th>Btw</th><th className="numeric">Bedrag excl.</th></tr></thead><tbody>{purchase.lines.map((line, i) => <tr key={i}><td>{line.name}</td><td>{line.qty}</td><td>{euros(line.price)}</td><td>{line.tax}%</td><td className="numeric">{euros(lineCents(line) / 100)}</td></tr>)}</tbody></table></div>
      <Totals value={totals(purchase.lines)} />
      {purchase.note && <div className="document-note"><strong>Opmerking</strong><p>{purchase.note}</p></div>}
    </article>
    {error && <p className="form-error" role="alert">{error}</p>}
    <div className="form-actions document-actions">
      {!purchase.sentAt && <button className="danger ghost" onClick={remove} disabled={busy} aria-label="Document verwijderen"><Trash2 size={17} /></button>}<span className="spacer" />
      {!purchase.sentAt && <button className="secondary" onClick={edit}>Bewerken</button>}
      <a className="secondary" href={"/api/pdf?id=" + encodeURIComponent(purchase.id)} target="_blank" rel="noreferrer"><Download size={16} /> PDF</a>
      <button className="secondary" onClick={() => window.print()}><Printer size={16} /> Afdrukken</button>
      {!purchase.sentAt && <button className="primary" onClick={send}><Send size={16} /> Verzenden</button>}
    </div>
  </div>;
}

function SendForm({ purchase, demo, back, done }: { purchase: Purchase; demo: boolean; back: () => void; done: () => Promise<void> }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    setBusy(true); setError("");
    try { await api("send", { id: purchase.id, to: values.get("to") }); await done(); }
    catch (failure) { setError((failure as Error).message); } finally { setBusy(false); }
  }
  return <form className="modal-body stack" onSubmit={send}><div className="form-heading"><h2>Document verzenden</h2><p>{demo ? "In deze demo wordt het versturen gesimuleerd." : purchase.number + " wordt als PDF-bijlage verzonden."}</p></div><label>E-mailadres ontvanger<input name="to" type="email" defaultValue={purchase.supplier.email} required /></label>{error && <p className="form-error" role="alert">{error}</p>}<div className="form-actions"><button type="button" className="secondary" onClick={back}><ArrowLeft size={16} /> Terug</button><button className="primary" disabled={busy}><Send size={16} /> {busy ? "Verzenden…" : "Verzenden"}</button></div></form>;
}

function ArchivePage({items,refresh,notify}:{items:Data["archived"];refresh:()=>Promise<void>;notify:(message:string)=>void}) { return <><div className="page-heading"><div><h1>Archief</h1><p>Herstel hier gearchiveerde klanten, leveranciers, producten en documenten.</p></div></div><section className="card directory-card"><div className="table-scroll"><table><thead><tr><th>Onderdeel</th><th>Naam</th><th>Gearchiveerd op</th><th /></tr></thead><tbody>{items.map(({group,record}:any)=><tr key={record.id}><td>{groups[group as Group]?.single || group}</td><td>{record.name || record.number}</td><td>{record.archivedAt ? dateLabel(record.archivedAt.slice(0,10)) : "—"}</td><td><button className="secondary" onClick={async()=>{await api("restore",{group,id:record.id});await refresh();notify("Item hersteld.");}}>Herstellen</button></td></tr>)}</tbody></table></div>{!items.length&&<div className="empty">Het archief is leeg.</div>}</section></> }

function SettingsPage({ user, settings, refresh, notify }: { user: User; settings: Settings; refresh: () => Promise<void>; notify: (message: string) => void }) {
  const [users, setUsers] = useState<User[]>([]);
  const [error, setError] = useState("");
  const [inviteError, setInviteError] = useState("");
  const [busy, setBusy] = useState(false);
  const [inviting, setInviting] = useState(false);
  const [link, setLink] = useState("");
  const [companyLogo, setCompanyLogo] = useState(settings.logo || "");
  const [profileError, setProfileError] = useState("");
  const loadUsers = useCallback(async () => setUsers((await api<{ users: User[] }>("users")).users), []);
  useEffect(() => { if (user.role === "admin") void loadUsers().catch(failure => setInviteError(failure.message)); }, [user.role, loadUsers]);
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = Object.fromEntries(new FormData(event.currentTarget));
    try { value.socials = JSON.parse(String(value.socials || "[]")); } catch { setError("Sociale kanalen moeten geldige JSON zijn."); return; }
    setBusy(true); setError("");
    try { await api("save", { group: "settings", value }); await refresh(); notify("Bedrijfsgegevens opgeslagen."); }
    catch (failure) { setError((failure as Error).message); } finally { setBusy(false); }
  }
  async function invite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const value = Object.fromEntries(new FormData(form));
    setInviting(true); setInviteError(""); setLink("");
    try {
      const response = await api<{ link?: string }>("invite", value);
      setLink(response.link || ""); form.reset(); await loadUsers();
      notify(response.link ? "Demo-uitnodiging aangemaakt." : "Uitnodiging verzonden.");
    } catch (failure) { setInviteError((failure as Error).message); } finally { setInviting(false); }
  }
  return <>
    <div className="page-heading"><div><h1>Instellingen</h1><p>Beheer je werkruimte en gebruikers.</p></div></div>
    <form className="card settings-card stack profile-settings" onSubmit={async event=>{event.preventDefault();const form=Object.fromEntries(new FormData(event.currentTarget));setProfileError("");try{await api("profile",form);notify("Profiel opgeslagen.");}catch(e){setProfileError((e as Error).message);}}}><div className="form-heading"><h2>Mijn profiel</h2><p>Pas je eigen accountgegevens aan.</p></div><div className="form-grid"><label>Naam<input name="name" defaultValue={user.name} required maxLength={120}/></label><label>E-mailadres<input type="email" name="email" defaultValue={user.email} required/></label></div>{profileError&&<p className="form-error">{profileError}</p>}<div><button className="primary">Profiel opslaan</button></div></form>
    {user.role === "admin" ? <div className="settings-grid">
      <form className="card settings-card stack" onSubmit={save}><div className="form-heading"><h2>Bedrijfsgegevens</h2><p>Deze gegevens staan op je inkoopdocumenten.</p></div><label>Bedrijfsnaam<input name="name" defaultValue={settings.name} maxLength={120} required /></label><label>E-mailadres<input name="email" type="email" defaultValue={settings.email} /></label><label>Adres<textarea name="address" defaultValue={settings.address} rows={3} maxLength={350} /></label><label>Bedrijfslogo<input type="file" accept="image/png,image/jpeg,image/webp" onChange={async event=>{const f=event.target.files?.[0];if(!f)return;if(f.size>1_400_000){setError("Logo moet kleiner zijn dan 1,4 MB.");return;}const r=new FileReader();r.onload=()=>{const form=event.currentTarget?.form;};r.readAsDataURL(f);}} /></label><label>Orderbevestiging onderwerp<input name="orderSubject" defaultValue={settings.orderSubject || "Orderbevestiging {number}"}/></label><label>Orderbevestiging e-mailtekst<textarea name="orderTemplate" defaultValue={settings.orderTemplate || "Beste {contact},\n\nHierbij ontvang je orderbevestiging {number}.\n\nMet vriendelijke groet,\n{company}"} rows={5}/></label><label>Wachtwoordherstel e-mailonderwerp<input name="resetSubject" defaultValue={settings.resetSubject || "Wachtwoordherstel Inkoopdesk"}/></label><label>Wachtwoordherstel e-mailtekst<textarea name="resetTemplate" defaultValue={settings.resetTemplate || "Hallo {name},\n\nStel binnen één uur je wachtwoord in via deze link:\n{link}\n\nGroet,\n{company}"} rows={5}/></label><label>Sociale kanalen (JSON met label en URL)<textarea name="socials" defaultValue={JSON.stringify(settings.socials || [])} rows={3}/></label>{error && <p className="form-error" role="alert">{error}</p>}<div><button className="primary" disabled={busy}>Opslaan</button></div></form>
      <div className="card settings-card"><form className="stack" onSubmit={invite}><div className="form-heading"><h2>Gebruikers</h2><p>Nodig een medewerker uit voor deze werkruimte.</p></div><label>Naam<input name="name" maxLength={120} required /></label><label>E-mailadres<input type="email" name="email" required /></label>{inviteError && <p className="form-error" role="alert">{inviteError}</p>}{link && <a className="text-button" target="_blank" rel="noreferrer" href={link}>Open de demo-uitnodiging</a>}<div><button className="primary" disabled={inviting}><Send size={16} /> Uitnodigen</button></div></form><ul className="user-list">{users.map(account => <li key={account.id}><span className="avatar">{initial(account.name)}</span><div><strong>{account.name}</strong><small>{account.email}</small></div><span className="user-role">{account.role === "admin" ? "Beheerder" : "Medewerker"}</span></li>)}</ul></div>
    </div> : <section className="card settings-card"><div className="form-heading"><h2>Je account</h2><p>{user.name} · {user.email}</p></div></section>}
  </>;
}
