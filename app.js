const { useState, useEffect, useMemo, useRef } = React;
const html = htm.bind(React.createElement);
const db = supabase.createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { flowType: "pkce" } });
const isLocalFile = location.protocol === "file:";
const homeUrl = () => location.origin + location.pathname;
// Supabase xatolarini o'zbekchaga o'giramiz
const uzError = (m = "") => {
  const t = m.toLowerCase();
  if (t.includes("already registered")) return "Bu email bilan akkaunt allaqachon mavjud";
  if (t.includes("invalid login")) return "Email yoki parol noto’g’ri";
  if (t.includes("not confirmed")) return "Email hali tasdiqlanmagan. Pochtangizni tekshiring";
  if (t.includes("email rate limit")) return "Supabase email yuborish limiti tugadi. Authentication → Sign In / Providers → Email da “Confirm email” ni o’chiring (yoki taxminan 1 soat kuting).";
  if (t.includes("rate limit") || t.includes("too many")) return "Juda ko’p urinish bo’ldi. 5–10 daqiqadan keyin qayta urining.";
  if (t.includes("different from the old") || t.includes("same password")) return "Yangi parol eskisidan farq qilsin";
  if (t.includes("provider is not enabled") || t.includes("unsupported provider")) return "Google orqali kirish hali sozlanmagan";
  if (t.includes("valid email") || t.includes("invalid email")) return "Email noto’g’ri kiritilgan";
  if (t.includes("password")) return "Parol talabga javob bermaydi (kamida 8 ta belgi)";
  return "Xatolik: " + m;
};
const checkPassword = (p) => (p.length < 8 ? "Parol kamida 8 ta belgidan iborat bo’lsin (masalan, 6 ta raqam va 2 ta harf)" : "");

const fmt = (n) => Math.round(n).toLocaleString("ru-RU") + " so’m";
const disc = (p) => (p.old_price && p.old_price > p.price ? Math.round((1 - p.price / p.old_price) * 100) : 0);
const ICONS_OLD = { Telefonlar: "📱", Noutbuklar: "💻", Quloqchinlar: "🎧", "Maishiy texnika": "🏠", "Kiyim-kechak": "👕", Poyabzal: "👟", Sport: "🏋️", "Uy-ro‘zg‘or": "☕" };
const ICONS = { Elektronika: "🔌", Telefonlar: "📱", Noutbuklar: "💻", Quloqchinlar: "🎧", "Maishiy texnika": "🏠", Kiyimlar: "👕", "Oyoq kiyimlar": "👟", "Uy jihozlari": "🛋️", Kosmetika: "💄", Kitoblar: "📚", Aksessuarlar: "⌚", "Bolalar uchun": "🧸", Sport: "🏋️" };
const STATUS = { new: "Yangi", accepted: "Qabul qilindi", shipping: "Yetkazilmoqda", completed: "Yetkazildi", cancelled: "Bekor qilindi" };
const imgSrc = (u) => u.replace(/^\//, ""); // "/images/a.jpg" -> "images/a.jpg" (faylni ochganda ishlashi uchun)
const go = (path) => { location.hash = path; };

function Img({ p }) {
  const [failed, setFailed] = useState(false);
  if (p.image_url && !failed) return html`<img src=${imgSrc(p.image_url)} alt=${p.name} loading="lazy" onError=${() => setFailed(true)} />`;
  return html`<span>${ICONS[p.categories?.name] || "🛍️"}</span>`;
}
function Price({ p }) {
  const d = disc(p) > 0;
  return html`<div>${d && html`<span class="old">${fmt(p.old_price)}</span>`}<span class=${"price" + (d ? " sale" : "")}>${fmt(p.price)}</span></div>`;
}
function Card({ p, add }) {
  const d = disc(p);
  return html`<article class="card">
    <a class="pic" href=${"#/product/" + p.id}><${Img} p=${p} />${d > 0 && html`<span class="badge">−${d}%</span>`}</a>
    <div class="info">
      <div class="titlerow"><a class="name" href=${"#/product/" + p.id}>${p.name}</a>
        <span class="mini">${p.rating ? html`<span class="stars">★</span> ${Number(p.rating).toFixed(1)} <small>(${p.review_count})</small>` : html`<small>Yangi</small>`}</span></div>
      <p class="short">${p.short_description || (p.description || "").slice(0, 100)}</p>
      <div class="pricerow"><${Price} p=${p} /><span class="pill">${p.categories?.name}</span></div>
      <button class="btn" disabled=${p.stock === 0} onClick=${() => add(p)}>${p.stock === 0 ? "Sotuvda yo’q" : "🛒 Savatga qo’shish"}</button>
    </div></article>`;
}

const toast = (m) => window.dispatchEvent(new CustomEvent("toast", { detail: m }));
function Toast() {
  const [m, setM] = useState("");
  useEffect(() => { let t; const f = (e) => { setM(e.detail); clearTimeout(t); t = setTimeout(() => setM(""), 2200); }; addEventListener("toast", f); return () => removeEventListener("toast", f); }, []);
  return m ? html`<div class="toast" role="status">${m}</div>` : null;
}

function Header({ user, profile, count, q, setQ, setCat, hash, isAdmin, signOut }) {
  const [text, setText] = useState(q); const [open, setOpen] = useState(false);
  const p = hash.split("?")[0];
  useEffect(() => { setOpen(false); }, [hash]);
  const name = profile?.full_name || user?.user_metadata?.full_name || user?.email || "";
  const tab = (href, label, on) => html`<a href=${"#" + href} class=${"tab" + (on ? " on" : "")}>${label}</a>`;
  const bi = (href, ico, label, on, n) => html`<a href=${"#" + href} class=${"bi" + (on ? " on" : "")}><span>${ico}</span>${label}${n > 0 && html`<i class="cnt">${n}</i>`}</a>`;
  return html`<${React.Fragment}><header class="top">
    <div class="wrap bar">
      <a href="#/" class="logo" onClick=${() => { setCat(""); setQ(""); setText(""); }}><span class="lg"><svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8h12l1 12H5L6 8z"/><path d="M9 8a3 3 0 0 1 6 0"/><path d="M9.5 13.5c.7 1 1.5 1.5 2.5 1.5s1.8-.5 2.5-1.5"/></svg></span>Orzu</a>
      <form class="search" onSubmit=${(e) => { e.preventDefault(); setQ(text.trim()); setCat(""); go("/"); }}>
        <input type="search" placeholder="Mahsulotlarni qidirish…" value=${text} onInput=${(e) => setText(e.target.value)} /></form>
      <div class="tabs">${tab("/", "Bosh sahifa", p === "/")}${tab("/categories", "Kategoriyalar", p === "/categories")}${tab("/orders", "Buyurtmalar", p === "/orders")}${tab("/ai", "✨ AI", p === "/ai")}${isAdmin && tab("/admin", "⚙️ Admin", p === "/admin")}</div>
      <div class="nav">
        <a href="#/cart" class="ico" aria-label="Savatcha">🛒${count > 0 && html`<i class="cnt">${count}</i>`}</a>
        ${user ? html`<div class="ddwrap"><button class="avatar sm" onClick=${() => setOpen(!open)} aria-label="Menyu">${(name[0] || "?").toUpperCase()}</button>
          ${open && html`<div class="bk" onClick=${() => setOpen(false)}></div><div class="dd"><div class="ddhead"><strong>${name}</strong><span class="rate">${user.email}</span></div>
            <a href="#/profile">👤 Profil</a><a href="#/orders">📦 Buyurtmalarim</a>${isAdmin && html`<a href="#/admin" class="adm">⚙️ Admin panel</a>`}
            <button onClick=${signOut}>🚪 Chiqish</button></div>`}</div>` : html`<a href="#/login" class="btn sm">Kirish</a>`}
      </div>
    </div>
</header>
    <nav class="bottom">${bi("/", "🏠", "Bosh", p === "/")}${bi("/categories", "🗂️", "Katalog", p === "/categories")}${bi("/cart", "🛒", "Savat", p === "/cart", count)}
      ${isAdmin && bi("/admin", "⚙️", "Admin", p === "/admin")}${user ? bi("/profile", "👤", "Profil", p === "/profile") : bi("/login", "🔑", "Kirish", p === "/login")}</nav><//>`;
}

function CategoryGrid({ cats, cat, pick }) {
  return html`<div class="catgrid">${cats.map((c) => html`<button key=${c.name} class=${"catbtn" + (cat === c.name ? " on" : "")} onClick=${() => pick(c.name)}><span class="ci">${ICONS[c.name] || "🛍️"}</span><span>${c.name}</span></button>`)}</div>`;
}

function CategoriesPage({ cats, pick }) {
  return html`<section><h2 class="sec">Kategoriyalar</h2><${CategoryGrid} cats=${cats} cat="" pick=${pick} /></section>`;
}

function Catalog({ products, cats, cat, q, add, pick, setCat }) {
  const [sort, setSort] = useState("default");
  const shown = useMemo(() => {
    let l = products.filter((p) => (!cat || p.categories?.name === cat) && p.name.toLowerCase().includes(q.toLowerCase()));
    if (sort === "asc") l = [...l].sort((a, b) => a.price - b.price);
    if (sort === "desc") l = [...l].sort((a, b) => b.price - a.price);
    return l;
  }, [products, cat, q, sort]);
  return html`<div>
    <section class="banner"><div class="hero"><span class="eyebrow">✦ Eng yaxshi takliflar</span><h1>Orzu’ga <span class="grad">xush kelibsiz!</span></h1><p>Siz uchun eng yaxshi mahsulotlar, eng qulay narxlarda!</p>
      <button class="btn" onClick=${() => document.getElementById("products").scrollIntoView({ behavior: "smooth" })}>Mahsulotlarni ko’rish →</button></div>
      <div class="art" aria-hidden="true"><svg viewBox="0 0 520 300" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="ph" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7d6bd6"/><stop offset="1" stop-color="#3f3189"/></linearGradient><linearGradient id="sc" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#efeaff"/><stop offset="1" stop-color="#c9bcf5"/></linearGradient></defs>
        <ellipse cx="270" cy="268" rx="215" ry="26" fill="#cdbbff"/><ellipse cx="270" cy="256" rx="190" ry="24" fill="#b59cff"/><ellipse cx="270" cy="246" rx="190" ry="22" fill="#c8b4ff"/>
        <rect x="285" y="82" width="200" height="132" rx="10" fill="#8f8ba3"/><rect x="292" y="89" width="186" height="118" rx="6" fill="url(#sc)"/><path d="M268 214h246l14 16H254z" fill="#a39fb6"/>
        <rect x="95" y="36" width="112" height="214" rx="24" fill="url(#ph)"/><rect x="104" y="46" width="94" height="194" rx="18" fill="#5a4aa8"/><rect x="112" y="56" width="42" height="42" rx="12" fill="#2d2466"/><circle cx="126" cy="70" r="7" fill="#7d73b8"/><circle cx="141" cy="84" r="7" fill="#7d73b8"/>
        <rect x="212" y="150" width="84" height="70" rx="28" fill="#fff"/><path d="M212 182h84" stroke="#e3dcf7" stroke-width="2"/><circle cx="254" cy="200" r="3" fill="#c9bcf5"/>
        <text x="400" y="50" font-size="30" fill="#fff">✦</text><text x="60" y="130" font-size="22" fill="#fff">✦</text><text x="470" y="150" font-size="26" fill="#fff">✦</text></svg></div></section>
    <div class="sechead"><h2 class="sec">Kategoriyalar</h2><a href="#/categories">Barchasini ko’rish →</a></div>
    <${CategoryGrid} cats=${cats} cat=${cat} pick=${pick} />
    <div class="toolbar" id="products"><h2 class="sec">${cat || (q ? "“" + q + "” natijalari" : "Mahsulotlar")} · ${shown.length}</h2>
      <span>${(cat || q) && html`<button class="link" onClick=${() => { setCat(""); }}>Tozalash</button>`}
      <select value=${sort} onChange=${(e) => setSort(e.target.value)}>
        <option value="default">Standart tartib</option><option value="asc">Narx: arzondan qimmatga</option><option value="desc">Narx: qimmatdan arzonga</option></select></span></div>
    ${shown.length === 0 ? html`<p class="empty">${cat ? "Bu kategoriyada hozircha mahsulot yo’q." : "Mahsulot topilmadi."}</p>` : html`<div class="grid">${shown.map((p) => html`<${Card} key=${p.id} p=${p} add=${add} />`)}</div>`}
  </div>`;
}

const Stars = ({ v, set }) => html`<span class=${"starin" + (set ? " live" : "")}>${[1, 2, 3, 4, 5].map((n) => set
  ? html`<button type="button" key=${n} class=${n <= v ? "on" : ""} aria-label=${n + " yulduz"} onClick=${() => set(n)}>★</button>`
  : html`<i key=${n} class=${n <= v ? "on" : ""}>★</i>`)}</span>`;
const shortName = (n) => { const a = (n || "Xaridor").trim().split(/\s+/); return a.length > 1 ? a[0] + " " + a[1][0].toUpperCase() + "." : a[0]; };

function Reviews({ p, user, reload }) {
  const [list, setList] = useState(null); const [can, setCan] = useState(false); const [editing, setEditing] = useState(false);
  const [rating, setRating] = useState(0); const [comment, setComment] = useState(""); const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  const load = () => db.from("reviews").select("*").eq("product_id", p.id).order("created_at", { ascending: false }).then(({ data, error }) => setList(error ? [] : data));
  useEffect(() => { setList(null); setEditing(false); load(); }, [p.id]);
  useEffect(() => { setCan(false); if (user) db.rpc("has_purchased", { p_product: p.id }).then(({ data }) => setCan(data === true)); }, [p.id, user]);
  const mine = user && list ? list.find((r) => r.user_id === user.id) : null;
  const all = list || []; const avg = all.length ? all.reduce((s, r) => s + r.rating, 0) / all.length : 0;
  async function submit(e) {
    e.preventDefault(); setErr("");
    if (!rating) return setErr("Yulduzchalarni bosib baho bering");
    if (file && !["image/jpeg", "image/png", "image/webp"].includes(file.type)) return setErr("Rasm JPG, PNG yoki WEBP bo’lsin");
    if (file && file.size > 2 * 1024 * 1024) return setErr("Rasm hajmi 2 MB dan oshmasin");
    setBusy(true);
    let image_url = mine?.image_url || null;
    if (file) {
      const path = user.id + "/" + Date.now() + "." + file.type.split("/")[1];
      const up = await db.storage.from("review-images").upload(path, file);
      if (up.error) { setBusy(false); return setErr("Rasm yuklanmadi: " + up.error.message); }
      image_url = db.storage.from("review-images").getPublicUrl(path).data.publicUrl;
    }
    const row = { rating, comment: comment.trim() || null, image_url };
    const res = mine ? await db.from("reviews").update(row).eq("id", mine.id) : await db.from("reviews").insert({ ...row, product_id: p.id, user_id: user.id });
    setBusy(false);
    if (res.error) return setErr(res.error.code === "42501" ? "Sharhni faqat shu mahsulotni buyurtma qilgan xaridor yoza oladi" : "Saqlanmadi: " + res.error.message);
    setEditing(false); setFile(null); toast("Sharhingiz saqlandi ✓"); await load(); reload();
  }
  async function remove() {
    if (!confirm("Sharhingiz o’chirilsinmi?")) return;
    const { error } = await db.from("reviews").delete().eq("id", mine.id);
    if (error) return toast("O’chirib bo’lmadi"); setRating(0); setComment(""); toast("Sharh o’chirildi"); await load(); reload();
  }
  const startEdit = () => { setRating(mine.rating); setComment(mine.comment || ""); setFile(null); setErr(""); setEditing(true); };
  const showForm = user && can && (!mine || editing);
  return html`<section class="panel revs"><h3>Sharhlar va baholar</h3>
    <div class="rsum"><div class="ravg"><b>${all.length ? avg.toFixed(1) : "—"}</b><div><${Stars} v=${Math.round(avg)} /></div><div class="rate">${all.length} ta sharh</div></div>
      <div>${[5, 4, 3, 2, 1].map((n) => { const c = all.filter((r) => r.rating === n).length; return html`<div class="rbar" key=${n}><span>${n} ★</span><span class="t"><i style=${{ width: (all.length ? (c / all.length) * 100 : 0) + "%" }}></i></span><span>${c}</span></div>`; })}</div></div>
    ${!user && html`<p class="rform">Sharh qoldirish uchun <a href="#/login">kiring</a>. Sharhni faqat mahsulotni buyurtma qilgan xaridorlar yoza oladi.</p>`}
    ${user && !can && !mine && html`<p class="rform">Bu mahsulotga baho berish uchun avval uni buyurtma qiling. Shunda sharhingiz “Xaridor” belgisi bilan chiqadi.</p>`}
    ${showForm && html`<form class="rform" onSubmit=${submit}><strong>${mine ? "Sharhni tahrirlash" : "Mahsulotga baho bering"}</strong>
      <div><${Stars} v=${rating} set=${setRating} /></div>
      <div class="field"><label>Fikringiz (ixtiyoriy)</label><textarea rows="3" maxLength="1000" value=${comment} onInput=${(e) => setComment(e.target.value)} placeholder="Mahsulot qanday? Sifati, o’lchami, yetkazib berish haqida yozing"></textarea></div>
      <div class="field"><label>Mahsulot rasmi (ixtiyoriy, 2 MB gacha)</label><input type="file" accept="image/jpeg,image/png,image/webp" onChange=${(e) => setFile(e.target.files[0] || null)} /></div>
      ${err && html`<p class="err">${err}</p>`}
      <button class="btn" disabled=${busy}>${busy ? "Saqlanmoqda…" : "Sharhni yuborish"}</button>${editing && html` <button type="button" class="btn ghost" onClick=${() => setEditing(false)}>Bekor qilish</button>`}</form>`}
    ${list === null && html`<p class="rate">Yuklanmoqda…</p>`}
    ${list && list.length === 0 && html`<p class="rate">Hali sharh yo’q. Birinchi bo’lib baho bering!</p>`}
    ${all.map((r) => html`<article class="rev" key=${r.id}><div class="rhead"><span class="avatar">${(r.author_name || "X")[0].toUpperCase()}</span>
      <strong>${shortName(r.author_name)}</strong><span class="vbadge">✓ Xaridor</span><span class="rate">${new Date(r.created_at).toLocaleDateString("ru-RU")}</span></div>
      <${Stars} v=${r.rating} />${r.comment && html`<p class="desc" style=${{ margin: 0 }}>${r.comment}</p>`}
      ${r.image_url && html`<a href=${r.image_url} target="_blank" rel="noopener"><img class="rimg" src=${r.image_url} alt="Xaridor rasmi" loading="lazy" /></a>`}
      ${user && r.user_id === user.id && !editing && html`<div><button class="link" onClick=${startEdit}>✎ Tahrirlash</button><button class="link dng" onClick=${remove}>O’chirish</button></div>`}</article>`)}
  </section>`;
}

function ProductPage({ p, add, products, user, reload }) {
  if (!p) return html`<p class="empty">Mahsulot topilmadi. <a href="#/">Katalogga qaytish</a></p>`;
  const r = Math.round(p.rating || 0), d = disc(p);
  const similar = (products || []).filter((x) => x.id !== p.id && x.category_id === p.category_id).slice(0, 4);
  const paras = (p.description || p.short_description || "").split(/\n+/).filter(Boolean);
  const row = (k, v) => html`<div class="irow"><span>${k}</span><b>${v}</b></div>`;
  return html`<div class="pp">
    <nav class="crumbs"><a href="#/">Bosh sahifa</a> › <a href="#/categories">${p.categories?.name}</a> › <span>${p.name}</span></nav>
    <div class="detail"><div class="pic big"><${Img} p=${p} />${d > 0 && html`<span class="badge">−${d}%</span>`}</div>
      <div class="buy"><span class="pill">${p.categories?.name}</span><h1>${p.name}</h1>
        ${p.rating ? html`<div><span class="stars">${"★".repeat(r)}${"☆".repeat(5 - r)}</span> <span class="rate">${Number(p.rating).toFixed(1)} · ${p.review_count} ta sharh</span></div>` : html`<div class="rate">Hali baholanmagan</div>`}
        ${p.short_description && html`<p class="lead">${p.short_description}</p>`}
        <div class="pbox"><${Price} p=${p} />${d > 0 && html`<span class="save">Tejaysiz: ${fmt(p.old_price - p.price)}</span>`}</div>
        <p class=${p.stock > 0 ? "ok" : "err"} style=${{ margin: "0 0 12px" }}>${p.stock > 5 ? "✓ Omborda bor" : p.stock > 0 ? "Oz qoldi: " + p.stock + " dona" : "Hozir sotuvda yo’q"}</p>
        <div class="buyrow"><button class="btn" disabled=${p.stock === 0} onClick=${() => add(p)}>🛒 Savatga qo’shish</button>
          <button class="btn ghost" disabled=${p.stock === 0} onClick=${() => { add(p); go("/cart"); }}>Hozir sotib olish</button></div></div></div>
    <div class="pcols"><section class="panel"><h3>Mahsulot haqida</h3>${paras.length ? paras.map((t, i) => html`<p class="desc" key=${i}>${t}</p>`) : html`<p class="rate">Tavsif hali qo’shilmagan.</p>`}</section>
      <section class="panel"><h3>Xususiyatlari</h3>${row("Kategoriya", p.categories?.name || "—")}${row("Narx", fmt(p.price))}${row("Omborda", p.stock + " dona")}${row("Reyting", p.rating ? Number(p.rating).toFixed(1) + " / 5" : "—")}${row("Mahsulot kodi", "#" + p.id)}</section></div>
    <${Reviews} p=${p} user=${user} reload=${reload} />
    ${similar.length > 0 && html`<div class="sechead"><h2 class="sec">O’xshash mahsulotlar</h2></div><div class="grid">${similar.map((x) => html`<${Card} key=${x.id} p=${x} add=${add} />`)}</div>`}</div>`;
}

function CartPage({ user, profile, cart, setQty, total, clear, reload }) {
  const [name, setName] = useState(profile?.full_name || "");
  const [phone, setPhone] = useState(profile?.phone || "");
  const [address, setAddress] = useState(profile?.address || "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault(); setError("");
    if (name.trim().length < 2) return setError("Ismingizni kiriting");
    if (!/^\+?[\d\s-]{9,15}$/.test(phone.trim())) return setError("Telefon raqamini to’g’ri kiriting");
    if (address.trim().length < 5) return setError("Manzilni kiriting");
    setBusy(true);
    const { error } = await db.rpc("create_order", { p_name: name, p_phone: phone, p_address: address,
      p_items: cart.map((i) => ({ product_id: i.product.id, quantity: i.quantity })) });
    setBusy(false);
    if (error) return setError("Buyurtma berilmadi: " + error.message);
    clear(); reload(); go("/orders?ok=1");
  }
  return html`<div class="cartbox">
    <section class="panel"><h2>Savat</h2>
      ${cart.length === 0 && html`<p class="empty">Savat bo’sh. <a href="#/">Katalogga o’tish</a></p>`}
      ${cart.map(({ product: p, quantity: n }) => html`<div class="row" key=${p.id}>
        <span class="thumb"><${Img} p=${p} /></span>
        <div class="grow"><strong>${p.name}</strong><div class="rate">${fmt(p.price)}</div>${p.stock <= 5 && html`<div class="low">Omborda atigi ${p.stock} dona</div>`}</div>
        <div class="qty"><button onClick=${() => setQty(p.id, n - 1)}>−</button><span>${n}</span><button disabled=${n >= p.stock} onClick=${() => setQty(p.id, n + 1)}>+</button></div>
        <button class="link" onClick=${() => setQty(p.id, 0)}>O’chirish</button></div>`)}
      <div class="row"><a href="#/" class="btn ghost">← Xaridni davom ettirish</a><strong>Jami: ${fmt(total)}</strong></div></section>
    <aside class="panel side"><h2>Buyurtma ma’lumotlari</h2>
      ${!user ? html`<p>Buyurtma berish uchun tizimga kiring.</p><a href="#/login" class="btn">Kirish</a> <a href="#/signup" class="btn ghost">Ro’yxatdan o’tish</a>` : html`
        <form onSubmit=${submit}>
          <div class="field"><label>Ism</label><input value=${name} onInput=${(e) => setName(e.target.value)} /></div>
          <div class="field"><label>Telefon</label><input placeholder="+998 90 123 45 67" value=${phone} onInput=${(e) => setPhone(e.target.value)} /></div>
          <div class="field"><label>Manzil</label><input value=${address} onInput=${(e) => setAddress(e.target.value)} /></div>
          <div class="row"><span>Jami summa</span><strong>${fmt(total)}</strong></div>
          ${error && html`<p class="err">${error}</p>`}
          <button class="btn full" disabled=${busy || !cart.length}>${busy ? "Yuborilmoqda…" : "Buyurtmani tasdiqlash"}</button>
          <p class="rate">Onlayn to’lov yo’q. Yakuniy narxni baza hisoblaydi.</p></form>`}
    </aside></div>`;
}

function PasswordInput({ label, value, onInput }) {
  const [show, setShow] = useState(false);
  return html`<div class="field"><label>${label}</label><div class="pw">
    <input type=${show ? "text" : "password"} value=${value} onInput=${onInput} required />
    <button type="button" class="eye" onClick=${() => setShow(!show)}>${show ? "Yashirish" : "Ko’rsatish"}</button></div></div>`;
}

async function googleSignIn(setError) {
  if (isLocalFile) return setError("Google orqali kirish uchun sayt internetga joylangan bo’lishi kerak (fayl kompyuterdan ochilganda ishlamaydi).");
  const { error } = await db.auth.signInWithOAuth({ provider: "google", options: { redirectTo: homeUrl() } });
  if (error) setError(uzError(error.message));
}

const strength = (p) => { if (!p) return -1; const n = (p.length >= 8) + (/[A-Za-z]/.test(p) && /\d/.test(p)) + (p.length >= 12 || /[^A-Za-z0-9]/.test(p)); return n <= 1 ? 0 : n - 1; };
const STR_LABEL = ["Zaif", "O’rtacha", "Kuchli"];
function AuthPage({ mode }) {
  const up = mode === "signup";
  const [f, setF] = useState({ name: "", email: "", p1: "" });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  const st = Math.min(2, strength(f.p1));
  async function submit(e) {
    e.preventDefault(); setError("");
    const email = f.email.trim(); const name = f.name.trim().replace(/\s+/g, " ");
    if (up) {
      if (name.split(" ").length < 2 || name.length < 5) return setError("Ism va familiyangizni to’liq yozing");
      if (checkPassword(f.p1)) return setError(checkPassword(f.p1));
    }
    setBusy(true);
    const res = up ? await db.auth.signUp({ email, password: f.p1, options: { data: { full_name: name } } })
                   : await db.auth.signInWithPassword({ email, password: f.p1 });
    setBusy(false);
    if (res.error) return setError(uzError(res.error.message));
    if (up && res.data.user && res.data.user.identities && res.data.user.identities.length === 0) return setError("Bu email bilan akkaunt allaqachon mavjud. Kirish sahifasiga o’ting.");
    if (!res.data.session) return setError("Akkaunt yaratildi, lekin Supabase’da “Confirm email” hali yoqilgan. Uni o’chiring (Authentication → Sign In / Providers → Email).");
    toast(up ? "Akkaunt yaratildi. Xush kelibsiz! 🎉" : "Tizimga kirdingiz ✓"); go("/profile");
  }
  return html`<div class="authwrap">
    <aside class="authside"><h2>${up ? "Orzu’ga qo’shiling" : "Qaytganingiz bilan!"}</h2>
      <ul><li>⚡ Ro’yxatdan o’tish 30 soniya oladi</li><li>🛒 Buyurtmalaringizni kuzating</li><li>📍 Manzilingiz saqlanadi — keyingi xarid tezroq</li></ul></aside>
    <form class="panel authform" onSubmit=${submit}><h2>${up ? "Akkaunt yaratish" : "Tizimga kirish"}</h2>
      ${up && html`<div class="field"><label>Ism va familiya</label><input value=${f.name} onInput=${set("name")} autocomplete="name" placeholder="Masalan: Gulmira Xasanova" required /></div>`}
      <div class="field"><label>Email manzili</label><input type="email" value=${f.email} onInput=${set("email")} autocomplete="email" placeholder="example@gmail.com" required /></div>
      <${PasswordInput} label=${up ? "Yangi parol yarating (kamida 8 ta belgi)" : "Parol"} value=${f.p1} onInput=${set("p1")} />
      ${up && f.p1 && html`<div class="meter" aria-label=${"Parol: " + STR_LABEL[st]}>${[0, 1, 2].map((i) => html`<i key=${i} class=${i <= st ? "on" + st : ""}></i>`)}</div>`}
      ${!up && html`<p style=${{ textAlign: "right", margin: "0 0 10px" }}><a href="#/forgot">Parolni unutdingizmi?</a></p>`}
      ${error && html`<p class="err">${error}</p>`}
      <button class="btn full" disabled=${busy}>${busy ? "Kuting…" : up ? "Akkaunt yaratish" : "Kirish"}</button>
      <p class="divider">yoki</p>
      <button type="button" class="gbtn" onClick=${() => googleSignIn(setError)}><b>G</b> Google bilan davom etish</button>
      <p>${up ? html`Hisobingiz bormi? <a href="#/login">Kirish</a>` : html`Ro’yxatdan o’tmaganmisiz? <a href="#/signup">Akkaunt yaratish</a>`}</p></form></div>`;
}

function ForgotPage() {
  const [email, setEmail] = useState(""); const [msg, setMsg] = useState(""); const [error, setError] = useState("");
  async function submit(e) {
    e.preventDefault(); setError(""); setMsg("");
    if (isLocalFile) return setError("Parolni tiklash uchun sayt internetga joylangan bo’lishi kerak.");
    const { error } = await db.auth.resetPasswordForEmail(email, { redirectTo: homeUrl() });
    if (error) setError(uzError(error.message)); else setMsg("Agar bu email ro’yxatdan o’tgan bo’lsa, tiklash havolasi yuborildi.");
  }
  return html`<form class="panel narrow" onSubmit=${submit}><h2>Parolni tiklash</h2>
    <div class="field"><label>Email manzili</label><input type="email" value=${email} onInput=${(e) => setEmail(e.target.value)} required /></div>
    ${error && html`<p class="err">${error}</p>`}${msg && html`<p class="ok">${msg}</p>`}
    <button class="btn full">Havola yuborish</button><p><a href="#/login">← Kirishga qaytish</a></p></form>`;
}

function ResetPage() {
  const [p1, setP1] = useState(""); const [p2, setP2] = useState(""); const [error, setError] = useState("");
  async function submit(e) {
    e.preventDefault(); setError("");
    if (checkPassword(p1)) return setError(checkPassword(p1));
    if (p1 !== p2) return setError("Parollar bir-biriga mos kelmadi");
    const { error } = await db.auth.updateUser({ password: p1 });
    if (error) return setError(uzError(error.message));
    alert("Parol yangilandi!"); go("/");
  }
  return html`<form class="panel narrow" onSubmit=${submit}><h2>Yangi parol o’rnatish</h2>
    <${PasswordInput} label="Yangi parol" value=${p1} onInput=${(e) => setP1(e.target.value)} />
    <${PasswordInput} label="Parolni takrorlang" value=${p2} onInput=${(e) => setP2(e.target.value)} />
    ${error && html`<p class="err">${error}</p>`}<button class="btn full">Saqlash</button></form>`;
}

function Modal({ title, onClose, children }) {
  useEffect(() => { const f = (e) => e.key === "Escape" && onClose(); addEventListener("keydown", f); return () => removeEventListener("keydown", f); }, []);
  return html`<div class="mback" onClick=${onClose}><div class="modal" role="dialog" aria-label=${title} onClick=${(e) => e.stopPropagation()}>
    <div class="mhead"><strong>${title}</strong><button class="x" onClick=${onClose} aria-label="Yopish">✕</button></div>${children}</div></div>`;
}

function ProfilePage({ user, profile, reloadProfile, signOut }) {
  const [modal, setModal] = useState(null); const [f, setF] = useState({ name: "", phone: "", address: "" });
  const [msg, setMsg] = useState(""); const [busy, setBusy] = useState(false); const [pw, setPw] = useState({ a: "", b: "" });
  if (!user) return html`<p class="empty">Profilni ko’rish uchun <a href="#/login">kiring</a>.</p>`;
  if (!profile) return html`<p class="empty">Yuklanmoqda…</p>`;
  const isAdmin = profile.role === "admin";
  const name = profile.full_name || user.user_metadata?.full_name || user.email;
  const open = (m) => { setMsg(""); setF({ name: profile.full_name || user.user_metadata?.full_name || "", phone: profile.phone || "", address: profile.address || "" }); setPw({ a: "", b: "" }); setModal(m); };
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  async function save(e) {
    e.preventDefault(); setMsg("");
    if (f.name.trim().length < 2) return setMsg("Ismingizni kiriting");
    if (f.phone.trim() && !/^\+?[\d\s-]{9,15}$/.test(f.phone.trim())) return setMsg("Telefon raqamini to’g’ri kiriting");
    setBusy(true);
    const { error } = await db.from("profiles").update({ full_name: f.name.trim(), phone: f.phone.trim() || null, address: f.address.trim() || null }).eq("id", user.id);
    setBusy(false);
    if (error) return setMsg("Saqlab bo’lmadi: " + error.message);
    await reloadProfile(); setModal(null); toast("Ma’lumotlar saqlandi ✓");
  }
  async function changePw(e) {
    e.preventDefault(); setMsg("");
    if (checkPassword(pw.a)) return setMsg(checkPassword(pw.a));
    if (pw.a !== pw.b) return setMsg("Parollar bir-biriga mos kelmadi");
    setBusy(true); const { error } = await db.auth.updateUser({ password: pw.a }); setBusy(false);
    if (error) return setMsg(uzError(error.message));
    setModal(null); toast("Parol yangilandi ✓");
  }
  const item = (ico, label, onClick, href, cls) => href ? html`<a class=${"mi " + (cls || "")} href=${href}><span>${ico}</span><b>${label}</b><i>›</i></a>`
    : html`<button class=${"mi " + (cls || "")} onClick=${onClick}><span>${ico}</span><b>${label}</b><i>›</i></button>`;
  const info = (label, v) => html`<div class="irow"><span>${label}</span><b class=${v ? "" : "none"}>${v || "Kiritilmagan"}</b></div>`;
  return html`<div class="pwrap">
    <aside><section class="panel pcard"><span class="avatar">${name[0].toUpperCase()}</span><h2>${name}</h2><div class="rate">${user.email}</div>
      <span class="pill">${isAdmin ? "👑 Administrator" : "Xaridor"}</span>${profile._problem && html`<p class="err rate">${profile._problem}</p>`}</section>
      <nav class="panel menu2">${item("📦", "Buyurtmalarim", null, "#/orders")}${item("🛒", "Savatcha", null, "#/cart")}${item("🔒", "Parolni o’zgartirish", () => open("pw"))}
        ${isAdmin && item("⚙️", "Admin panel", null, "#/admin", "adm")}${item("🚪", "Chiqish", signOut, null, "out")}</nav></aside>
    <section class="panel"><div class="sechead" style=${{ margin: "0 0 8px" }}><h3 style=${{ margin: 0 }}>Shaxsiy ma’lumotlar</h3><button class="btn ghost sm" onClick=${() => open("edit")}>✎ Tahrirlash</button></div>
      ${info("Ism", name)}${info("Email", user.email)}${info("Telefon", profile.phone)}${info("Manzil", profile.address)}${info("Ro’yxatdan o’tgan", new Date(user.created_at).toLocaleDateString("ru-RU"))}</section>
    ${modal === "edit" && html`<${Modal} title="Ma’lumotlarni tahrirlash" onClose=${() => setModal(null)}><form onSubmit=${save}>
      <div class="field"><label>Ism va familiya</label><input value=${f.name} onInput=${set("name")} /></div>
      <div class="field"><label>Telefon</label><input type="tel" value=${f.phone} onInput=${set("phone")} placeholder="+998 90 123 45 67" /></div>
      <div class="field"><label>Yetkazib berish manzili</label><input value=${f.address} onInput=${set("address")} placeholder="Shahar, ko’cha, uy" /></div>
      ${msg && html`<p class="err">${msg}</p>`}<button class="btn full" disabled=${busy}>${busy ? "Saqlanmoqda…" : "Saqlash"}</button></form><//>`}
    ${modal === "pw" && html`<${Modal} title="Parolni o’zgartirish" onClose=${() => setModal(null)}><form onSubmit=${changePw}>
      <${PasswordInput} label="Yangi parol" value=${pw.a} onInput=${(e) => setPw({ ...pw, a: e.target.value })} />
      <${PasswordInput} label="Parolni takrorlang" value=${pw.b} onInput=${(e) => setPw({ ...pw, b: e.target.value })} />
      ${msg && html`<p class="err">${msg}</p>`}<button class="btn full" disabled=${busy}>Yangilash</button></form><//>`}
  </div>`;
}

function OrdersPage({ user, showOk }) {
  const [orders, setOrders] = useState(null);
  useEffect(() => {
    if (user) db.from("orders").select("*, order_items(*)").order("created_at", { ascending: false }).then(({ data }) => setOrders(data || []));
  }, [user]);
  if (!user) return html`<p class="empty">Buyurtmalarni ko’rish uchun <a href="#/login">kiring</a>.</p>`;
  return html`<section><h2>Mening buyurtmalarim</h2>
    ${showOk && html`<p class="ok">Buyurtma qabul qilindi. Rahmat!</p>`}
    ${orders === null && html`<p class="empty">Yuklanmoqda…</p>`}
    ${orders && orders.length === 0 && html`<p class="empty">Hali buyurtma yo’q.</p>`}
    ${(orders || []).map((o) => html`<article class="panel" key=${o.id}>
      <div class="row"><strong>#${o.id} · ${new Date(o.created_at).toLocaleDateString("ru-RU")}</strong><span class=${"status " + o.status}>${STATUS[o.status]}</span></div>
      ${o.order_items.map((i) => html`<div class="rate" key=${i.id}>${i.product_name} × ${i.quantity} — ${fmt(i.unit_price * i.quantity)}${i.product_id && o.status !== "cancelled" && html` · <a href=${"#/product/" + i.product_id}>⭐ Baho berish</a>`}</div>`)}
      <p><strong>Jami: ${fmt(o.total)}</strong></p></article>`)}</section>`;
}

// ================= ADMIN PANEL =================
// Himoya: bu yerdagi tekshiruv faqat qulaylik uchun. Haqiqiy himoya Supabase'da (RLS va is_admin()).
function AdminPage({ user, profile, cats, products, reload }) {
  const [tab, setTab] = useState("products");
  if (!user) return html`<p class="empty">Admin panel uchun <a href="#/login">kiring</a>.</p>`;
  if (!profile) return html`<p class="empty">Yuklanmoqda…</p>`;
  if (profile.role !== "admin") return html`<div class="panel narrow"><h2>Ruxsat yo’q</h2><p>Sizning rolingiz: <b>${profile.role || "user"}</b>. ${profile._problem ? "(" + profile._problem + ")" : ""} Admin bo’lish uchun Supabase’da <b>profiles</b> jadvalida o’z qatoringizdagi <b>role</b> ni <b>admin</b> qiling, so’ng sahifani yangilang.</p><a href="#/profile" class="btn">Profilga</a></div>`;
  const tabs = [["products", "Mahsulotlar"], ["categories", "Kategoriyalar"], ["orders", "Buyurtmalar"]];
  return html`<div class="adminwrap"><h2 class="sec">Admin panel</h2>
    <div class="tabs">${tabs.map(([k, l]) => html`<button key=${k} class=${"tab" + (tab === k ? " on" : "")} onClick=${() => setTab(k)}>${l}</button>`)}</div>
    ${tab === "products" && html`<${AdminProducts} cats=${cats} products=${products} reload=${reload} />`}
    ${tab === "categories" && html`<${AdminCategories} cats=${cats} reload=${reload} />`}
    ${tab === "orders" && html`<${AdminOrders} reload=${reload} />`}</div>`;
}

const EMPTY = { name: "", short_description: "", description: "", price: "", old_price: "", category_id: "", stock: "0", image_url: "" };
function AdminProducts({ cats, products, reload }) {
  const [form, setForm] = useState(null); const [file, setFile] = useState(null);
  const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const openNew = () => { setForm({ ...EMPTY }); setFile(null); setError(""); };
  const openEdit = (p) => { setForm({ id: p.id, name: p.name, short_description: p.short_description || "", description: p.description || "", price: String(p.price), old_price: p.old_price ? String(p.old_price) : "", category_id: String(p.category_id || ""), stock: String(p.stock), image_url: p.image_url || "" }); setFile(null); setError(""); };

  async function save(e) {
    e.preventDefault(); setError("");
    const price = Number(form.price), old = form.old_price === "" ? null : Number(form.old_price), stock = Number(form.stock);
    if (form.name.trim().length < 2) return setError("Mahsulot nomini kiriting");
    if (!(price > 0)) return setError("Narx 0 dan katta bo’lsin");
    if (old !== null && !(old > price)) return setError("Eski narx hozirgi narxdan katta bo’lsin (yoki bo’sh qoldiring)");
    if (!Number.isInteger(stock) || stock < 0) return setError("Soni 0 yoki undan katta butun son bo’lsin");
    if (!form.category_id) return setError("Kategoriyani tanlang");
    if (file && !["image/jpeg", "image/png", "image/webp"].includes(file.type)) return setError("Rasm JPG, PNG yoki WEBP bo’lsin");
    if (file && file.size > 2 * 1024 * 1024) return setError("Rasm hajmi 2 MB dan oshmasin");
    setBusy(true);
    let image_url = form.image_url || null;
    if (file) {
      const path = Date.now() + "-" + Math.random().toString(36).slice(2, 8) + "." + file.type.split("/")[1];
      const up = await db.storage.from("product-images").upload(path, file);
      if (up.error) { setBusy(false); return setError("Rasm yuklanmadi: " + up.error.message); }
      image_url = db.storage.from("product-images").getPublicUrl(path).data.publicUrl;
    }
    const row = { name: form.name.trim(), short_description: form.short_description.trim() || null, description: form.description.trim() || null, price, old_price: old, category_id: Number(form.category_id), stock, image_url };
    const res = form.id ? await db.from("products").update(row).eq("id", form.id) : await db.from("products").insert(row);
    setBusy(false);
    if (res.error) return setError("Saqlanmadi: " + res.error.message);
    await reload(); setForm(null);
  }
  async function del(p) {
    if (!confirm("“" + p.name + "” o’chirilsinmi?")) return;
    const { error } = await db.from("products").delete().eq("id", p.id);
    if (error) alert("O’chirib bo’lmadi: " + error.message); else reload();
  }

  if (form) return html`<form class="panel adminform" onSubmit=${save}><h3>${form.id ? "Mahsulotni tahrirlash" : "Yangi mahsulot"}</h3>
    <div class="field"><label>Nomi</label><input value=${form.name} onInput=${set("name")} /></div>
    <div class="field"><label>Qisqa tavsif (katalogda ko’rinadi, 1–2 gap)</label><input value=${form.short_description} onInput=${set("short_description")} /></div>
    <div class="field"><label>To’liq tavsif (mahsulot sahifasida ko’rinadi; abzaslarni Enter bilan ajrating)</label><textarea rows="9" value=${form.description} onInput=${set("description")}></textarea></div>
    <div class="two"><div class="field"><label>Narx (so’m)</label><input type="number" min="1" value=${form.price} onInput=${set("price")} /></div>
      <div class="field"><label>Eski narx (chegirma bo’lsa)</label><input type="number" min="1" value=${form.old_price} onInput=${set("old_price")} /></div></div>
    <div class="two"><div class="field"><label>Kategoriya</label><select value=${form.category_id} onChange=${set("category_id")}><option value="">Tanlang…</option>${cats.map((c) => html`<option key=${c.id} value=${c.id}>${c.name}</option>`)}</select></div>
      <div class="field"><label>Ombordagi soni</label><input type="number" min="0" value=${form.stock} onInput=${set("stock")} /></div></div>
    <div class="field"><label>Rasm (JPG, PNG, WEBP, 2 MB gacha)</label><input type="file" accept="image/jpeg,image/png,image/webp" onChange=${(e) => setFile(e.target.files[0] || null)} />
      ${form.image_url && !file && html`<span class="rate">Hozirgi rasm saqlanadi. Yangisini tanlasangiz, almashadi.</span>`}</div>
    ${error && html`<p class="err">${error}</p>`}
    <button class="btn" disabled=${busy}>${busy ? "Saqlanmoqda…" : "Saqlash"}</button> <button type="button" class="btn ghost" onClick=${() => setForm(null)}>Bekor qilish</button></form>`;

  return html`<div><p><button class="btn" onClick=${openNew}>+ Mahsulot qo’shish</button> <span class="rate">Jami: ${products.length} ta</span></p>
    <div class="tblwrap"><table class="tbl"><thead><tr><th>Rasm</th><th>Nomi</th><th>Kategoriya</th><th>Narx</th><th>Soni</th><th>Amallar</th></tr></thead><tbody>
      ${products.map((p) => html`<tr key=${p.id}><td><span class="thumb"><${Img} p=${p} /></span></td><td>${p.name}</td><td>${p.categories?.name}</td>
        <td>${fmt(p.price)}</td><td>${p.stock}</td>
        <td><button class="link" onClick=${() => openEdit(p)}>Tahrirlash</button> <button class="link dng" onClick=${() => del(p)}>O’chirish</button></td></tr>`)}</tbody></table></div></div>`;
}

function AdminCategories({ cats, reload }) {
  const [name, setName] = useState(""); const [error, setError] = useState("");
  async function add(e) {
    e.preventDefault(); setError("");
    if (name.trim().length < 2) return setError("Kategoriya nomini kiriting");
    const { error } = await db.from("categories").insert({ name: name.trim() });
    if (error) return setError(error.code === "23505" ? "Bunday kategoriya allaqachon bor" : "Qo’shilmadi: " + error.message);
    setName(""); reload();
  }
  async function del(c) {
    if (!confirm("“" + c.name + "” o’chirilsinmi?")) return;
    const { error } = await db.from("categories").delete().eq("id", c.id);
    if (error) alert(error.code === "23503" ? "Bu kategoriyada mahsulotlar bor. Avval ularni boshqa kategoriyaga o’tkazing yoki o’chiring." : "O’chirib bo’lmadi: " + error.message);
    else reload();
  }
  return html`<div><form class="addcat" onSubmit=${add}><input placeholder="Yangi kategoriya nomi" value=${name} onInput=${(e) => setName(e.target.value)} /><button class="btn">Qo’shish</button></form>
    ${error && html`<p class="err">${error}</p>`}
    ${cats.map((c) => html`<div class="row" key=${c.id}><span>${c.name}</span><button class="link dng" onClick=${() => del(c)}>O’chirish</button></div>`)}</div>`;
}

function AdminOrders({ reload }) {
  const [orders, setOrders] = useState(null); const [error, setError] = useState("");
  const load = () => db.from("orders").select("*, order_items(*)").order("created_at", { ascending: false })
    .then(({ data, error }) => { if (error) setError(error.message); else setOrders(data); });
  useEffect(() => { load(); }, []);
  async function change(id, status) {
    const { error } = await db.rpc("update_order_status", { p_order_id: id, p_status: status });
    if (error) alert("Holat o’zgarmadi: " + error.message);
    await load(); reload();
  }
  if (error) return html`<p class="err">${error}</p>`;
  if (!orders) return html`<p class="empty">Yuklanmoqda…</p>`;
  if (!orders.length) return html`<p class="empty">Hali buyurtma yo’q.</p>`;
  return html`<div>${orders.map((o) => html`<article class="panel" key=${o.id}>
    <div class="row"><strong>#${o.id} · ${new Date(o.created_at).toLocaleString("ru-RU")}</strong>
      <select value=${o.status} disabled=${o.status === "cancelled"} onChange=${(e) => change(o.id, e.target.value)}>${Object.keys(STATUS).map((k) => html`<option key=${k} value=${k}>${STATUS[k]}</option>`)}</select></div>
    <div>${o.customer_name} · ${o.phone}</div><div class="rate">${o.address}</div>
    ${o.order_items.map((i) => html`<div class="rate" key=${i.id}>${i.product_name} × ${i.quantity} — ${fmt(i.unit_price * i.quantity)}</div>`)}
    <p><strong>Jami: ${fmt(o.total)}</strong></p></article>`)}</div>`;
}

const AI_SUGG = ["Eng yaxshi reytingli mahsulotlar", "Chegirmadagi mahsulotlar", "500 000 so’mgacha sovg’a g’oyalari", "Tanlashga yordam bering"];
const Rich = ({ t }) => html`<span>${String(t).split("**").map((x, i) => (i % 2 ? html`<b key=${i}>${x}</b>` : x))}</span>`;
function ChatPage({ user }) {
  const key = "chats:" + (user ? user.id : "guest");
  const read = () => { try { return JSON.parse(localStorage.getItem(key)) || []; } catch (e) { return []; } };
  const [chats, setChats] = useState(read); const [cur, setCur] = useState(() => read().sort((a, b) => b.ts - a.ts)[0]?.id || null);
  const [text, setText] = useState(""); const [busy, setBusy] = useState(false); const [side, setSide] = useState(false); const end = useRef(null);
  useEffect(() => { const l = read(); setChats(l); setCur(l.sort((a, b) => b.ts - a.ts)[0]?.id || null); }, [key]);
  useEffect(() => { try { localStorage.setItem(key, JSON.stringify(chats)); } catch (e) {} }, [chats]);
  const chat = chats.find((c) => c.id === cur); const msgs = chat ? chat.msgs : [];
  useEffect(() => { end.current && end.current.scrollIntoView({ behavior: "smooth", block: "end" }); }, [msgs.length, busy, cur]);
  const newChat = () => { setCur(null); setSide(false); setText(""); };
  const del = (id) => { if (!confirm("Bu chat o’chirilsinmi?")) return; setChats((l) => l.filter((c) => c.id !== id)); if (cur === id) setCur(null); };
  async function ask(question) {
    const q = question.trim(); if (!q || busy) return;
    const history = msgs.filter((m) => !m.err).slice(-6).map((m) => ({ role: m.me ? "user" : "assistant", text: m.text }));
    const um = { me: true, text: q }; let id = cur;
    if (!id) { id = Math.random().toString(36).slice(2, 10); setCur(id); setChats((l) => [{ id, title: q.slice(0, 40), ts: Date.now(), msgs: [um] }, ...l]); }
    else setChats((l) => l.map((c) => (c.id === id ? { ...c, ts: Date.now(), msgs: [...c.msgs, um] } : c)));
    setText(""); setBusy(true);
    const { data, error } = await db.functions.invoke("ai-assistant", { body: { question: q, history } });
    setBusy(false);
    const reply = error || !data ? { text: "Kechirasiz, hozir javob bera olmayman. Birozdan keyin urinib ko’ring.", products: [], err: true } : { text: data.message, products: data.products || [] };
    setChats((l) => l.map((c) => (c.id === id ? { ...c, msgs: [...c.msgs, reply] } : c)));
  }
  return html`<div class="aichat">
    <aside class=${"aside" + (side ? " open" : "")}><button class="btn full" onClick=${newChat}>＋ Yangi chat</button>
      <div class="clist">${chats.length === 0 && html`<p class="rate" style=${{ padding: "8px" }}>Chatlaringiz shu yerda saqlanadi.</p>`}
        ${[...chats].sort((a, b) => b.ts - a.ts).map((c) => html`<div key=${c.id} class=${"citem" + (c.id === cur ? " on" : "")}>
          <button class="ctitle" onClick=${() => { setCur(c.id); setSide(false); }}>${c.title}</button><button class="cdel" aria-label="O’chirish" onClick=${() => del(c.id)}>🗑</button></div>`)}</div></aside>
    ${side && html`<div class="bk" onClick=${() => setSide(false)}></div>`}
    <section class="amain">
      <div class="ahead"><button class="ico mbtn" onClick=${() => setSide(true)} aria-label="Chatlar">☰</button>
        <div class="grow"><strong>✨ Orzu AI</strong><div class="rate">Mos mahsulotni topishga yordam beraman</div></div><button class="btn ghost sm" onClick=${newChat}>＋ Yangi</button></div>
      <div class="amsgs">
        ${msgs.length === 0 && html`<div class="awelcome"><div class="art">✨</div><h2>Salom! Nima izlayapsiz?</h2>
          <p class="rate">Byudjet, kimga sovg’a ekani yoki kerakli mahsulotni yozing.</p><div class="sugg">${AI_SUGG.map((x) => html`<button key=${x} onClick=${() => ask(x)}>${x}</button>`)}</div></div>`}
        ${msgs.map((m, i) => html`<div key=${i} class=${"m" + (m.me ? " me" : "")}><${Rich} t=${m.text} />
          ${(m.products || []).map((p) => html`<a key=${p.id} class="rec" href=${"#/product/" + p.id}><span class="thumb"><${Img} p=${p} /></span><span><strong>${p.name}</strong><br /><span class="rate">${fmt(p.price)}</span></span></a>`)}</div>`)}
        ${busy && html`<div class="m typing" aria-label="Yozmoqda"><i></i><i></i><i></i></div>`}<div ref=${end}></div></div>
      <form class="asend" onSubmit=${(e) => { e.preventDefault(); ask(text); }}>
        <textarea rows="1" value=${text} maxLength="500" placeholder="Savolingizni yozing…" onInput=${(e) => setText(e.target.value)}
          onKeyDown=${(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); ask(text); } }}></textarea>
        <button class="btn ai" disabled=${busy || !text.trim()}>Yuborish</button></form></section></div>`;
}
function Chat({ hide }) {
  return hide ? null : html`<a class="fab" href="#/ai" aria-label="AI yordamchi"><span class="fbub">AI yordamchi</span><span class="fbot">🤖</span></a>`;
}

function App() {
  const [hash, setHash] = useState(location.hash.slice(1) || "/");
  useEffect(() => { const f = () => { setHash(location.hash.slice(1) || "/"); window.scrollTo(0, 0); }; addEventListener("hashchange", f); return () => removeEventListener("hashchange", f); }, []);
  const [user, setUser] = useState(null); const [profile, setProfile] = useState(null);
  const [products, setProducts] = useState([]); const [cats, setCats] = useState([]);
  const [loading, setLoading] = useState(true); const [err, setErr] = useState("");
  const [cat, setCat] = useState(""); const [q, setQ] = useState("");
  const [cart, setCart] = useState(() => { try { return JSON.parse(localStorage.getItem("cart")) || []; } catch (e) { return []; } });
  useEffect(() => { try { localStorage.setItem("cart", JSON.stringify(cart)); } catch (e) {} }, [cart]);

  function reload() {
    return Promise.all([db.from("products").select("*, categories(name)").order("id"), db.from("categories").select("name").order("id")]).then(([p, c]) => {
      if (p.error || c.error) setErr("Ma’lumotlarni yuklab bo’lmadi. SQL fayllar ishga tushirilganini tekshiring.");
      else { setProducts(p.data); setCats(c.data); }
      setLoading(false);
    });
  }
  const loadProfile = (u) => db.from("profiles").select("*").eq("id", u.id).maybeSingle().then(({ data, error }) => setProfile(data || { role: "user", _problem: error ? "Profilni o’qib bo’lmadi: " + error.message : "Bazada sizning profil qatoringiz yo’q" }));
  useEffect(() => {
    reload();
    db.auth.getSession().then(({ data }) => {
      setUser(data.session?.user ?? null);
      if (location.search.includes("code=")) history.replaceState(null, "", location.pathname + location.hash); // ?code=... ni tozalaymiz
    });
    const { data } = db.auth.onAuthStateChange((event, s) => {
      setUser(s?.user ?? null);
      if (event === "PASSWORD_RECOVERY") go("/reset");
    });
    return () => data.subscription.unsubscribe();
  }, []);
  useEffect(() => { if (user) loadProfile(user); else setProfile(null); }, [user]);

  const add = (p) => { toast("✓ Savatga qo’shildi"); addRaw(p); };
  const addRaw = (p) => setCart((l) => l.find((i) => i.product.id === p.id)
    ? l.map((i) => (i.product.id === p.id ? { ...i, quantity: Math.min(i.quantity + 1, p.stock) } : i)) : [...l, { product: p, quantity: 1 }]);
  const setQty = (id, n) => setCart((l) => (n <= 0 ? l.filter((i) => i.product.id !== id) : l.map((i) => (i.product.id === id ? { ...i, quantity: Math.min(n, i.product.stock) } : i))));
  const count = cart.reduce((s, i) => s + i.quantity, 0);
  const total = cart.reduce((s, i) => s + i.quantity * i.product.price, 0);
  const pick = (name) => { setCat(name); setQ(""); go("/"); };
  const signOut = async () => { await db.auth.signOut(); go("/"); };

  const [path, query] = hash.split("?");
  let page;
  if (path === "/login") page = html`<${AuthPage} mode="login" />`;
  else if (path === "/signup") page = html`<${AuthPage} mode="signup" />`;
  else if (path === "/forgot") page = html`<${ForgotPage} />`;
  else if (path === "/reset") page = html`<${ResetPage} />`;
  else if (path === "/profile") page = html`<${ProfilePage} user=${user} profile=${profile} reloadProfile=${() => loadProfile(user)} signOut=${signOut} />`;
  else if (path === "/orders") page = html`<${OrdersPage} user=${user} showOk=${query === "ok=1"} />`;
  else if (path === "/ai") page = html`<${ChatPage} user=${user} />`;
  else if (loading) page = html`<p class="empty">Yuklanmoqda…</p>`;
  else if (err) page = html`<p class="empty err">${err}</p>`;
  else if (path === "/admin") page = html`<${AdminPage} user=${user} profile=${profile} cats=${cats} products=${products} reload=${reload} />`;
  else if (path.startsWith("/product/")) page = html`<${ProductPage} p=${products.find((p) => String(p.id) === path.split("/")[2])} add=${add} products=${products} user=${user} reload=${reload} />`;
  else if (path === "/cart") page = html`<${CartPage} key=${user ? user.id + (profile ? "p" : "") : "x"} user=${user} profile=${profile} cart=${cart} setQty=${setQty} total=${total} clear=${() => setCart([])} reload=${reload} />`;
  else if (path === "/categories") page = html`<${CategoriesPage} cats=${cats} pick=${pick} />`;
  else page = html`<${Catalog} products=${products} cats=${cats} cat=${cat} q=${q} add=${add} pick=${pick} setCat=${setCat} />`;

  return html`<div><${Header} isAdmin=${profile?.role === "admin"} user=${user} profile=${profile} signOut=${signOut} count=${count} q=${q} setQ=${setQ} setCat=${setCat} hash=${hash} />
    <main class="wrap">${page}</main><footer class="foot wrap"><span>🛍️ <b>Orzu</b> — orzuingizdagi xaridlar</span><span>© 2026 Orzu</span></footer><${Chat} hide=${path === "/ai"} /><${Toast} /></div>`;
}
ReactDOM.createRoot(document.getElementById("root")).render(html`<${App} />`);

