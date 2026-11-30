import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./config.js";
import "./style.css";

const districts = [
  "Balaka", "Blantyre", "Chikwawa", "Chiradzulu", "Dedza", "Dowa",
  "Karonga", "Kasungu", "Likoma", "Lilongwe", "Machinga", "Mangochi",
  "Mchinji", "Mulanje", "Mwanza", "Mzimba", "Neno", "Nkhata Bay",
  "Nkhotakota", "Nsanje", "Ntcheu", "Ntchisi", "Phalombe", "Rumphi",
  "Salima", "Thyolo", "Zomba", "Chitipa"
].sort((a, b) => a.localeCompare(b));

const configured = !SUPABASE_URL.startsWith("YOUR_") && !SUPABASE_ANON_KEY.startsWith("YOUR_");
const supabase = configured ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;
const app = document.querySelector("#app");

let currentUser = null;
let profile = null;
let activeTab = "home";
let feedChannel = null;
let messageChannel = null;
let currentChat = null;
let cachedPosts = [];
let cachedProfiles = [];

const escapeHTML = (value = "") => String(value).replace(/[&<>"']/g, c => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[c]));

function notify(message, type = "info") {
  const old = document.querySelector(".toast");
  if (old) old.remove();
  const el = document.createElement("div");
  el.className = `toast ${type}`;
  el.textContent = message;
  document.body.append(el);
  setTimeout(() => el.remove(), 3800);
}

function initials(name = "TC") {
  return name.trim().split(/\s+/).slice(0, 2).map(x => x[0]?.toUpperCase() || "").join("");
}

function dateLabel(date) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(date));
}

function showSetup() {
  app.innerHTML = `
    <main class="setup-screen">
      <div class="brand-mark">TC<span>_</span></div>
      <p class="eyebrow">INITIAL CONFIGURATION</p>
      <h1>Connect your<br><span>Supabase backend.</span></h1>
      <p class="muted">The Through Chart frontend is ready. Add your Supabase project details to <code>src/config.js</code>, then deploy to GitHub Pages.</p>
      <div class="setup-card">
        <h3>Configuration needed</h3>
        <ol>
          <li>Create a Supabase project.</li>
          <li>Run the SQL in <code>supabase/schema.sql</code>.</li>
          <li>Copy the Project URL and anon/public key into <code>src/config.js</code>.</li>
          <li>Configure email OTP as explained in <code>README.md</code>.</li>
        </ol>
      </div>
      <a class="button primary" href="https://supabase.com/dashboard" target="_blank" rel="noreferrer">Open Supabase <span>↗</span></a>
    </main>`;
}

function renderAuth(mode = "login", step = "details", draft = {}) {
  document.body.classList.remove("light");
  const isSignup = mode === "signup";
  if (isSignup && step === "details") {
    app.innerHTML = `
      <main class="auth-layout">
        <section class="auth-aside">
          <div class="brand-mark">TC<span>_</span></div>
          <div>
            <p class="eyebrow">MALAWI CAMPUS NETWORK</p>
            <h1>Your campus.<br><span>Your people.</span></h1>
            <p class="muted">A place to share ideas, find your community and stay connected.</p>
          </div>
          <div class="aside-foot">THROUGH CHART <span>•</span> CONNECT / SHARE / CHAT</div>
        </section>
        <section class="auth-main">
          <div class="auth-box">
            <div class="mobile-brand brand-mark">TC<span>_</span></div>
            <p class="eyebrow">CREATE YOUR ACCOUNT / 01</p>
            <h2>Join the network.</h2>
            <p class="muted">Tell us a little about yourself to get started.</p>
            <form id="signup-form" class="form-grid">
              <label class="wide">Full name<input name="full_name" autocomplete="name" required maxlength="100" placeholder="e.g. Alex Banda" /></label>
              <label>District<select name="district" required><option value="">Choose district</option>${districts.map(d => `<option>${escapeHTML(d)}</option>`).join("")}</select></label>
              <label>Phone number<input name="phone" type="tel" autocomplete="tel" required placeholder="+265 ..." /></label>
              <label class="wide">College / university<input name="college" required maxlength="120" placeholder="Your institution" /></label>
              <label class="wide">Email address<input name="email" type="email" autocomplete="email" required placeholder="you@example.com" /></label>
              <button class="button primary wide" type="submit">Send verification code <span>→</span></button>
            </form>
            <p class="switch-auth">Already have an account? <button class="text-button" id="to-login">Log in</button></p>
          </div>
        </section>
      </main>`;
    document.querySelector("#signup-form").addEventListener("submit", async e => {
      e.preventDefault();
      const data = Object.fromEntries(new FormData(e.currentTarget));
      data.email = data.email.trim().toLowerCase();
      if (!/^\+?[0-9\s()-]{7,20}$/.test(data.phone)) return notify("Enter a valid phone number.", "error");
      if (!districts.includes(data.district)) return notify("Choose one of the 28 Malawi districts.", "error");
      try {
        const { error } = await supabase.auth.signInWithOtp({
          email: data.email,
          options: {
            shouldCreateUser: true,
            data: {
              full_name: data.full_name.trim(),
              district: data.district,
              phone: data.phone.trim(),
              college: data.college.trim()
            }
          }
        });
        if (error) throw error;
        renderAuth("signup", "verify", data);
        notify("Verification code sent. Check your email.", "success");
      } catch (err) { notify(err.message, "error"); }
    });
    document.querySelector("#to-login").onclick = () => renderAuth("login");
  } else if (isSignup && step === "verify") {
    app.innerHTML = `
      <main class="auth-layout single">
        <section class="auth-main">
          <div class="auth-box">
            <div class="brand-mark">TC<span>_</span></div>
            <p class="eyebrow">EMAIL VERIFICATION / 02</p>
            <h2>Check your inbox.</h2>
            <p class="muted">We sent a one-time code to <strong>${escapeHTML(draft.email)}</strong>. Enter it below.</p>
            <form id="verify-form" class="form-stack">
              <label>6-digit verification code<input name="token" inputmode="numeric" autocomplete="one-time-code" required minlength="6" maxlength="8" placeholder="000000" /></label>
              <label>Create password<input name="password" type="password" autocomplete="new-password" required minlength="9" placeholder="At least 9 characters" /></label>
              <p class="hint">Use at least 9 characters, one number and one uppercase letter.</p>
              <button class="button primary" type="submit">Verify & create account <span>→</span></button>
            </form>
            <button class="text-button back-button" id="back-signup">← Back to details</button>
          </div>
        </section>
      </main>`;
    document.querySelector("#verify-form").addEventListener("submit", async e => {
      e.preventDefault();
      const fd = new FormData(e.currentTarget);
      const token = String(fd.get("token")).trim();
      const password = String(fd.get("password"));
      if (password.length < 9 || !/[0-9]/.test(password) || !/[A-Z]/.test(password)) {
        return notify("Password must be 9+ characters with a number and uppercase letter.", "error");
      }
      try {
        const { data, error } = await supabase.auth.verifyOtp({ email: draft.email, token, type: "email" });
        if (error) throw error;
        if (!data.session) throw new Error("Email verified, but no session was returned. Try logging in.");
        const { error: passwordError } = await supabase.auth.updateUser({ password });
        if (passwordError) throw passwordError;
        currentUser = data.user;
        await ensureProfile(draft);
        await loadProfile();
        renderApp();
        notify("Welcome to Through Chart!", "success");
      } catch (err) { notify(err.message, "error"); }
    });
    document.querySelector("#back-signup").onclick = () => renderAuth("signup");
  } else {
    app.innerHTML = `
      <main class="auth-layout">
        <section class="auth-aside">
          <div class="brand-mark">TC<span>_</span></div>
          <div>
            <p class="eyebrow">MALAWI CAMPUS NETWORK</p>
            <h1>Good to see<br><span>you again.</span></h1>
            <p class="muted">Your conversations and campus community are waiting.</p>
          </div>
          <div class="aside-foot">THROUGH CHART <span>•</span> CONNECT / SHARE / CHAT</div>
        </section>
        <section class="auth-main">
          <div class="auth-box">
            <div class="mobile-brand brand-mark">TC<span>_</span></div>
            <p class="eyebrow">MEMBER ACCESS</p>
            <h2>Log in.</h2>
            <p class="muted">Enter your account details to continue.</p>
            <form id="login-form" class="form-stack">
              <label>Email address<input name="email" type="email" autocomplete="email" required placeholder="you@example.com" /></label>
              <label>Password<input name="password" type="password" autocomplete="current-password" required placeholder="Your password" /></label>
              <button class="button primary" type="submit">Access account <span>→</span></button>
            </form>
            <p class="switch-auth">New to Through Chart? <button class="text-button" id="to-signup">Create account</button></p>
          </div>
        </section>
      </main>`;
    document.querySelector("#login-form").addEventListener("submit", async e => {
      e.preventDefault();
      const fd = new FormData(e.currentTarget);
      try {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: String(fd.get("email")).trim().toLowerCase(),
          password: String(fd.get("password"))
        });
        if (error) throw error;
        currentUser = data.user;
        await loadProfile();
        renderApp();
      } catch (err) { notify(err.message, "error"); }
    });
    document.querySelector("#to-signup").onclick = () => renderAuth("signup");
  }
}

async function ensureProfile(data = {}) {
  const user = currentUser || (await supabase.auth.getUser()).data.user;
  if (!user) return;
  const meta = user.user_metadata || {};
  const row = {
    id: user.id,
    email: user.email,
    full_name: data.full_name || meta.full_name || "New member",
    district: data.district || meta.district || "",
    phone: data.phone || meta.phone || "",
    college: data.college || meta.college || ""
  };
  const { error } = await supabase.from("profiles").upsert(row, { onConflict: "id" });
  if (error) console.error("Profile save:", error.message);
}

async function loadProfile() {
  if (!currentUser) return;
  const { data, error } = await supabase.from("profiles").select("*").eq("id", currentUser.id).maybeSingle();
  if (error) console.error(error.message);
  profile = data || {
    id: currentUser.id, email: currentUser.email,
    full_name: currentUser.user_metadata?.full_name || "Member",
    district: currentUser.user_metadata?.district || "",
    college: currentUser.user_metadata?.college || ""
  };
}

function renderApp() {
  document.body.classList.toggle("light", localStorage.getItem("tc-theme") === "light");
  app.innerHTML = `
    <div class="app-shell">
      <aside class="sidebar">
        <div class="brand-mark">TC<span>_</span></div>
        <div class="side-label">WORKSPACE</div>
        <nav class="side-nav">
          <button data-tab="home" class="${activeTab === "home" ? "active" : ""}"><span>⌂</span> Home</button>
          <button data-tab="inbox" class="${activeTab === "inbox" ? "active" : ""}"><span>▤</span> Inbox</button>
          <button data-tab="settings" class="${activeTab === "settings" ? "active" : ""}"><span>⚙</span> Settings</button>
        </nav>
        <div class="sidebar-bottom">
          <div class="online-dot"></div><span>NETWORK ACTIVE</span>
          <div class="mini-profile"><div class="avatar">${escapeHTML(initials(profile?.full_name))}</div><div><strong>${escapeHTML(profile?.full_name || "Member")}</strong><small>${escapeHTML(profile?.college || "Campus member")}</small></div></div>
        </div>
      </aside>
      <main class="main-panel">
        <header class="topbar">
          <div><p class="eyebrow">THROUGH CHART / MALAWI</p><h2 id="page-title">${activeTab === "home" ? "Campus feed" : activeTab === "inbox" ? "Your inbox" : "Settings"}</h2></div>
          <div class="top-actions"><span class="network-status"><i></i> LIVE NETWORK</span><div class="avatar">${escapeHTML(initials(profile?.full_name))}</div></div>
        </header>
        <section id="view" class="view"></section>
      </main>
      <nav class="mobile-nav">
        <button data-tab="home" class="${activeTab === "home" ? "active" : ""}">⌂<small>Home</small></button>
        <button data-tab="inbox" class="${activeTab === "inbox" ? "active" : ""}">▤<small>Inbox</small></button>
        <button data-tab="settings" class="${activeTab === "settings" ? "active" : ""}">⚙<small>Settings</small></button>
      </nav>
    </div>`;
  document.querySelectorAll("[data-tab]").forEach(btn => btn.addEventListener("click", () => {
    activeTab = btn.dataset.tab;
    renderApp();
  }));
  if (activeTab === "home") renderHome();
  if (activeTab === "inbox") renderInbox();
  if (activeTab === "settings") renderSettings();
}

async function renderHome() {
  const view = document.querySelector("#view");
  view.innerHTML = `
    <div class="content-grid">
      <div class="feed-column">
        <form id="post-form" class="composer panel">
          <div class="composer-head"><div class="avatar">${escapeHTML(initials(profile?.full_name))}</div><span>Share something with your campus network...</span></div>
          <textarea name="content" maxlength="2000" required placeholder="What's happening on campus?"></textarea>
          <div class="composer-foot"><span class="hint">Keep it respectful. Maximum 2,000 characters.</span><button class="button primary small" type="submit">Publish post ↗</button></div>
        </form>
        <div class="section-heading"><div><p class="eyebrow">COMMUNITY ACTIVITY</p><h3>Latest transmissions</h3></div><button id="refresh-feed" class="icon-button" title="Refresh feed">↻</button></div>
        <div id="posts-list" class="posts-list"><div class="loading">Loading community posts...</div></div>
      </div>
      <aside class="right-rail">
        <div class="panel welcome-card"><p class="eyebrow">WELCOME TO THE NETWORK</p><h3>One campus.<br><span>Many voices.</span></h3><p class="muted">Connect with students across Malawi. Share ideas, ask questions and build your community.</p></div>
        <div class="panel info-card"><p class="eyebrow">YOUR PROFILE</p><h3>${escapeHTML(profile?.full_name || "Member")}</h3><p>${escapeHTML(profile?.college || "College not set")}</p><p class="muted">${escapeHTML(profile?.district || "District not set")}, Malawi</p></div>
      </aside>
    </div>`;
  document.querySelector("#post-form").addEventListener("submit", async e => {
    e.preventDefault();
    const content = new FormData(e.currentTarget).get("content").trim();
    if (!content) return;
    const { error } = await supabase.from("posts").insert({ user_id: currentUser.id, content });
    if (error) return notify(error.message, "error");
    e.currentTarget.reset();
    notify("Your post is live.", "success");
    await loadPosts();
  });
  document.querySelector("#refresh-feed").onclick = loadPosts;
  await loadPosts();
  if (feedChannel) await supabase.removeChannel(feedChannel);
  feedChannel = supabase.channel("public-posts")
    .on("postgres_changes", { event: "*", schema: "public", table: "posts" }, loadPosts)
    .subscribe();
}

async function loadPosts() {
  const list = document.querySelector("#posts-list");
  if (!list) return;
  const { data, error } = await supabase.from("posts")
    .select("id,user_id,content,created_at,profiles(full_name,college,district)")
    .order("created_at", { ascending: false }).limit(60);
  if (error) { list.innerHTML = `<div class="empty panel">Could not load posts: ${escapeHTML(error.message)}</div>`; return; }
  cachedPosts = data || [];
  if (!cachedPosts.length) {
    list.innerHTML = `<div class="empty panel"><div class="empty-icon">⌁</div><h3>Nothing here yet.</h3><p>Be the first to share something with the network.</p></div>`;
    return;
  }
  list.innerHTML = cachedPosts.map(post => `
    <article class="post panel">
      <div class="post-top"><div class="avatar">${escapeHTML(initials(post.profiles?.full_name))}</div><div class="post-author"><strong>${escapeHTML(post.profiles?.full_name || "Campus member")}</strong><small>${escapeHTML(post.profiles?.college || "College member")} · ${escapeHTML(post.profiles?.district || "Malawi")}</small></div><time>${escapeHTML(dateLabel(post.created_at))}</time></div>
      <p class="post-content">${escapeHTML(post.content).replace(/\n/g, "<br>")}</p>
      <div class="post-actions"><button class="like-button" data-like="${post.id}">♡ <span>Like</span></button><span class="post-tag">PUBLIC POST</span></div>
    </article>`).join("");
  list.querySelectorAll("[data-like]").forEach(btn => btn.addEventListener("click", async () => {
    const post = cachedPosts.find(p => p.id === btn.dataset.like);
    const { error } = await supabase.from("likes").upsert({ post_id: post.id, user_id: currentUser.id }, { onConflict: "post_id,user_id", ignoreDuplicates: true });
    if (error) notify(error.message, "error");
    else { btn.classList.add("liked"); btn.innerHTML = "♥ <span>Liked</span>"; }
  }));
}

async function renderInbox() {
  const view = document.querySelector("#view");
  view.innerHTML = `
    <div class="inbox-layout panel">
      <section class="chat-list">
        <div class="chat-list-head"><p class="eyebrow">DIRECT MESSAGES</p><h3>Conversations</h3></div>
        <form id="new-chat-form" class="new-chat-form"><input name="email" type="email" required placeholder="Start chat by email..." /><button class="button primary small" aria-label="Find user">+</button></form>
        <div id="contacts" class="contacts"><div class="loading">Loading conversations...</div></div>
      </section>
      <section class="chat-window" id="chat-window">
        <div class="empty-chat"><div class="empty-icon">▤</div><h3>Your space to talk.</h3><p>Choose a conversation or start a new one using someone's registered email.</p></div>
      </section>
    </div>`;
  document.querySelector("#new-chat-form").addEventListener("submit", async e => {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get("email")).trim().toLowerCase();
    if (email === currentUser.email.toLowerCase()) return notify("You cannot start a chat with yourself.", "error");
    const { data, error } = await supabase.from("profiles").select("id,full_name,college,email").eq("email", email).maybeSingle();
    if (error || !data) return notify("No Through Chart account found with that email.", "error");
    currentChat = data;
    await renderConversation();
    e.currentTarget.reset();
  });
  await loadContacts();
}

async function loadContacts() {
  const contacts = document.querySelector("#contacts");
  if (!contacts) return;
  const { data, error } = await supabase.from("messages")
    .select("sender_id,recipient_id,content,created_at")
    .or(`sender_id.eq.${currentUser.id},recipient_id.eq.${currentUser.id}`)
    .order("created_at", { ascending: false }).limit(150);
  if (error) { contacts.innerHTML = `<p class="hint">${escapeHTML(error.message)}</p>`; return; }
  const ids = [...new Set((data || []).map(m => m.sender_id === currentUser.id ? m.recipient_id : m.sender_id))];
  if (!ids.length) { contacts.innerHTML = `<div class="empty-contact">No conversations yet.<br>Start one using an email above.</div>`; return; }
  const { data: people } = await supabase.from("profiles").select("id,full_name,college,email").in("id", ids);
  cachedProfiles = people || [];
  contacts.innerHTML = cachedProfiles.map(person => {
    const last = data.find(m => m.sender_id === person.id || m.recipient_id === person.id);
    return `<button class="contact ${currentChat?.id === person.id ? "selected" : ""}" data-contact="${person.id}"><div class="avatar">${escapeHTML(initials(person.full_name))}</div><div><strong>${escapeHTML(person.full_name)}</strong><small>${escapeHTML(last?.content || person.college || "Open conversation")}</small></div></button>`;
  }).join("");
  contacts.querySelectorAll("[data-contact]").forEach(btn => btn.onclick = async () => {
    currentChat = cachedProfiles.find(p => p.id === btn.dataset.contact);
    await renderConversation();
    contacts.querySelectorAll(".contact").forEach(x => x.classList.toggle("selected", x === btn));
  });
}

async function renderConversation() {
  const panel = document.querySelector("#chat-window");
  if (!panel || !currentChat) return;
  panel.innerHTML = `
    <div class="conversation-head"><div class="avatar">${escapeHTML(initials(currentChat.full_name))}</div><div><strong>${escapeHTML(currentChat.full_name)}</strong><small>${escapeHTML(currentChat.college || "Through Chart member")}</small></div><span class="online-dot"></span></div>
    <div id="message-list" class="message-list"><div class="loading">Loading messages...</div></div>
    <form id="message-form" class="message-form"><input name="content" required maxlength="2000" autocomplete="off" placeholder="Write a message..." /><button class="button primary" type="submit">Send ↗</button></form>`;
  await loadMessages();
  document.querySelector("#message-form").addEventListener("submit", async e => {
    e.preventDefault();
    const input = e.currentTarget.elements.content;
    const content = input.value.trim();
    if (!content) return;
    const { error } = await supabase.from("messages").insert({
      sender_id: currentUser.id, recipient_id: currentChat.id, content
    });
    if (error) return notify(error.message, "error");
    input.value = "";
    await loadMessages();
    await loadContacts();
  });
  if (messageChannel) await supabase.removeChannel(messageChannel);
  messageChannel = supabase.channel(`messages-${currentUser.id}-${currentChat.id}`)
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, payload => {
      const m = payload.new;
      if ([currentUser.id, currentChat.id].includes(m.sender_id) &&
          [currentUser.id, currentChat.id].includes(m.recipient_id)) loadMessages();
    }).subscribe();
}

async function loadMessages() {
  const list = document.querySelector("#message-list");
  if (!list || !currentChat) return;
  const { data, error } = await supabase.from("messages").select("*")
    .or(`and(sender_id.eq.${currentUser.id},recipient_id.eq.${currentChat.id}),and(sender_id.eq.${currentChat.id},recipient_id.eq.${currentUser.id})`)
    .order("created_at", { ascending: true }).limit(300);
  if (error) { list.innerHTML = `<p class="hint">${escapeHTML(error.message)}</p>`; return; }
  list.innerHTML = (data || []).length ? data.map(m => `
    <div class="message-row ${m.sender_id === currentUser.id ? "mine" : ""}">
      <div class="bubble">${escapeHTML(m.content).replace(/\n/g, "<br>")}<small>${escapeHTML(dateLabel(m.created_at))}</small></div>
    </div>`).join("") : `<div class="empty-chat"><p>No messages yet. Say hello 👋</p></div>`;
  list.scrollTop = list.scrollHeight;
}

function renderSettings() {
  const view = document.querySelector("#view");
  const isLight = document.body.classList.contains("light");
  view.innerHTML = `
    <div class="settings-wrap">
      <section class="panel settings-card"><p class="eyebrow">ACCOUNT PROFILE</p><h3>Your details</h3>
        <form id="profile-form" class="form-grid">
          <label class="wide">Full name<input name="full_name" required maxlength="100" value="${escapeHTML(profile?.full_name || "")}" /></label>
          <label>District<select name="district">${districts.map(d => `<option ${profile?.district === d ? "selected" : ""}>${escapeHTML(d)}</option>`).join("")}</select></label>
          <label>Phone number<input name="phone" value="${escapeHTML(profile?.phone || "")}" /></label>
          <label class="wide">College / university<input name="college" required value="${escapeHTML(profile?.college || "")}" /></label>
          <label class="wide">Email address<input value="${escapeHTML(currentUser.email)}" disabled /></label>
          <button class="button primary wide" type="submit">Save profile</button>
        </form>
      </section>
      <section class="panel settings-card"><p class="eyebrow">APPEARANCE</p><h3>Interface theme</h3><p class="muted">Choose how Through Chart looks on this device.</p>
        <div class="theme-choice"><button id="dark-theme" class="${!isLight ? "chosen" : ""}">◐ Dark mode</button><button id="light-theme" class="${isLight ? "chosen" : ""}">☼ Light mode</button></div>
      </section>
      <section class="panel settings-card danger-zone"><p class="eyebrow">SESSION CONTROL</p><h3>Sign out</h3><p class="muted">End your current session on this device.</p><button id="logout" class="button danger">Log out</button></section>
    </div>`;
  document.querySelector("#profile-form").addEventListener("submit", async e => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    const { error } = await supabase.from("profiles").update(data).eq("id", currentUser.id);
    if (error) return notify(error.message, "error");
    await loadProfile(); renderApp(); notify("Profile updated.", "success");
  });
  document.querySelector("#dark-theme").onclick = () => setTheme("dark");
  document.querySelector("#light-theme").onclick = () => setTheme("light");
  document.querySelector("#logout").onclick = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) return notify(error.message, "error");
    currentUser = null; profile = null; activeTab = "home";
    renderAuth("login");
  };
}

function setTheme(theme) {
  localStorage.setItem("tc-theme", theme);
  document.body.classList.toggle("light", theme === "light");
  renderApp();
}

async function start() {
  if (!configured) return showSetup();
  const { data: { session } } = await supabase.auth.getSession();
  currentUser = session?.user || null;
  if (currentUser) {
    await loadProfile();
    renderApp();
  } else renderAuth("login");
  supabase.auth.onAuthStateChange((_event, sessionNow) => {
    if (!sessionNow && currentUser) {
      currentUser = null; profile = null; renderAuth("login");
    }
  });
}

start();

