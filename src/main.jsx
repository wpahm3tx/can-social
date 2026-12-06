
import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { createClient } from "@supabase/supabase-js";
import Admin from "./Admin";
import Feed from "./Feed";
import Badge from "./Badge";
import logo from "../Uluyan Kurt ve Kızıl Dünya Logo.png";
import "./style.css";

const db = createClient(
  "https://ljxntffslaiktvowfrhy.supabase.co",
  "sb_publishable_ocK6GDjELMi0f6qD0NrpVQ_ZkkmURzf"
);

const empty = {
  username: "",
  full_name: "",
  bio: "",
  website: "",
  avatar_url: ""
};

function check(result) {
  if (result.error) throw result.error;
  return result.data;
}

function App() {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState("login");
  const [page, setPage] = useState("home");
  const [profile, setProfile] = useState(empty);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const [admin, setAdmin] = useState(false);
  const [verified, setVerified] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [avatar, setAvatar] = useState(null);
  const [recovery, setRecovery] = useState(false);
  const [allowed, setAllowed] = useState(false);

  async function action(fn) {
    setBusy(true);
    setMessage("");

    try {
      await fn();
    } catch (e) {
      setMessage(e.message || "Bir hata oluştu.");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    db.auth.getSession().then(({ data, error }) => {
      if (error) setMessage(error.message);
      setSession(data.session);
      if (!data.session) setLoading(false);
    });

    const { data } = db.auth.onAuthStateChange(
      (event, currentSession) => {
        setSession(currentSession);

        if (event === "PASSWORD_RECOVERY") {
          setPassword("");
          setRecovery(true);
        }
      }
    );

    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    let active = true;
    setAdmin(false);
    setVerified(false);
    setAllowed(false);

    if (!session) {
      setLoading(false);
      return;
    }

    setLoading(true);

    async function load() {
      try {
        const enabled = check(
          await db.rpc("social_active")
        );

        if (!enabled) {
          await db.auth.signOut();
          throw new Error("Hesabınız askıya alınmış.");
        }

        const p = check(
          await db.from("profiles")
            .select("*")
            .eq("id", session.user.id)
            .maybeSingle()
        );

        const role = check(
          await db.rpc("social_is_admin")
        );

        const status = check(
          await db.from("social_status")
            .select("verified")
            .eq("user_id", session.user.id)
            .maybeSingle()
        );

        if (!active) return;

        setAdmin(role === true);
        setVerified(status?.verified === true);

        setProfile(p || {
          ...empty,
          full_name:
            session.user.user_metadata?.full_name || "",
          username:
            session.user.user_metadata?.username || ""
        });

        setAllowed(true);
        setPage(p ? "home" : "profile");

      } catch (e) {
        if (active) setMessage(e.message);
      } finally {
        if (active) setLoading(false);
      }
    }

    load();
    return () => { active = false; };

  }, [session?.user.id]);

  async function auth(e) {
    e.preventDefault();

    await action(async () => {
      if (recovery) {
        check(await db.auth.updateUser({ password }));
        setRecovery(false);
        setMessage("Şifreniz değiştirildi.");

      } else if (mode === "register") {
        if (password !== repeat) {
          throw new Error("Şifreler aynı değil.");
        }

        const result = check(await db.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: {
              username: profile.username.toLowerCase().trim(),
              full_name: profile.full_name.trim()
            },
            emailRedirectTo: window.location.origin
          }
        }));

        setMessage(
          result.session
            ? "Hesabınız oluşturuldu."
            : "E-posta onay bağlantınızı kontrol edin."
        );

      } else if (mode === "forgot") {
        check(await db.auth.resetPasswordForEmail(
          email.trim(),
          { redirectTo: window.location.origin }
        ));

        setMessage("Şifre sıfırlama bağlantısı gönderildi.");

      } else {
        check(await db.auth.signInWithPassword({
          email: email.trim(),
          password
        }));
      }

      setPassword("");
      setRepeat("");
    });
  }

  async function logout() {
    await action(async () => {
      check(await db.auth.signOut());
      setSession(null);
      setProfile(empty);
      setMode("login");
      setPage("home");
      setRecovery(false);
      setAvatar(null);
    });
  }

  async function saveProfile(e) {
    e.preventDefault();

    await action(async () => {
      let avatarUrl = profile.avatar_url;

      if (avatar) {
        const formats = {
          "image/jpeg": "jpg",
          "image/png": "png",
          "image/webp": "webp"
        };

        if (!formats[avatar.type] || avatar.size > 5242880) {
          throw new Error("En fazla 5 MB JPG, PNG veya WEBP yükleyin.");
        }

        const path =
          session.user.id + "/avatar." + formats[avatar.type];

        check(await db.storage.from("avatars").upload(
          path,
          avatar,
          { upsert: true, contentType: avatar.type }
        ));

        avatarUrl =
          db.storage.from("avatars")
            .getPublicUrl(path).data.publicUrl +
          "?v=" + Date.now();
      }

      const result = await db.from("profiles").upsert({
        id: session.user.id,
        username: profile.username.toLowerCase().trim(),
        full_name: profile.full_name.trim(),
        bio: profile.bio || "",
        website: profile.website || "",
        avatar_url: avatarUrl
      }).select().single();

      if (result.error?.code === "23505") {
        throw new Error("Bu kullanıcı adı zaten alınmış.");
      }

      setProfile(check(result));
      setAvatar(null);
      setPage("home");
      setMessage("Profil kaydedildi.");
    });
  }

  const field = key => ({
    value: profile[key] || "",
    onChange: e => setProfile(old => ({
      ...old,
      [key]: e.target.value
    }))
  });

  if (loading) {
    return (
      <div className="loading-screen">
        <img src={logo} className="brand-logo" alt="CAN SOCIAL" />
        <h2>CAN SOCIAL</h2>
        <p>Yükleniyor...</p>
      </div>
    );
  }

  if (!session || recovery) {
    return (
      <div className="social-auth">
        <div className="auth-card">
          <img src={logo} className="brand-logo" alt="CAN SOCIAL" />
          <h1>CAN <span>SOCIAL</span></h1>
          <p>Türkiye'den dünyaya 🇹🇷</p>

          <h2>
            {recovery ? "Yeni Şifre" :
             mode === "register" ? "Hesap Oluştur" :
             mode === "forgot" ? "Şifremi Unuttum" :
             "Giriş Yap"}
          </h2>

          <form onSubmit={auth}>
            {!recovery && mode === "register" && <>
              <input required maxLength="80"
                placeholder="Ad Soyad"
                {...field("full_name")} />

              <input required
                pattern="[a-zA-Z0-9_.]{3,24}"
                placeholder="Kullanıcı adı"
                {...field("username")} />
            </>}

            {!recovery && <input
              required type="email"
              placeholder="E-posta adresi"
              value={email}
              onChange={e => setEmail(e.target.value)}
            />}

            {(recovery || mode !== "forgot") && <input
              required type="password"
              minLength="8"
              placeholder="Şifre"
              value={password}
              onChange={e => setPassword(e.target.value)}
            />}

            {!recovery && mode === "register" && <input
              required type="password"
              placeholder="Şifre tekrar"
              value={repeat}
              onChange={e => setRepeat(e.target.value)}
            />}

            <button disabled={busy}>
              {busy ? "İşlem yapılıyor..." :
               recovery ? "Şifreyi Kaydet" :
               mode === "register" ? "Kayıt Ol" :
               mode === "forgot" ? "Bağlantı Gönder" :
               "Giriş Yap"}
            </button>
          </form>

          {!recovery && <>
            <button className="ghost" onClick={() => {
              setMessage("");
              setMode(mode === "login" ? "register" : "login");
            }}>
              {mode === "login" ? "Hesap Oluştur" : "Girişe Dön"}
            </button>

            {mode === "login" && <button
              className="ghost"
              onClick={() => setMode("forgot")}>
              Şifremi Unuttum
            </button>}
          </>}

          {message && <p className="message">{message}</p>}

          <small>© 2026 CAN SOFTWARE</small>
        </div>
      </div>
    );
  }

  if (!allowed) {
    return (
      <div className="social-auth">
        <div className="auth-card">
          <img src={logo} className="brand-logo" alt="CAN SOCIAL" />
          <p>{message || "Hesap bilgileri yüklenemedi."}</p>
          <button onClick={logout}>Çıkış Yap</button>
        </div>
      </div>
    );
  }

  const menu = [
    ["home", "⌂", "Ana Sayfa"],
    ["search", "⌕", "Profil Ara"],
    ["messages", "✉", "Mesajlar"],
    ["stories", "◉", "Hikâyeler"],
    ["reels", "▶", "Reels"],
    ["create", "＋", "Paylaş"],
    ["profile", "◎", "Profilim"]
  ];

  return (
    <div className="social-shell">
      <aside className="social-sidebar">
        <img src={logo} className="sidebar-logo" alt="CAN SOCIAL" />
        <h2>CAN <span>SOCIAL</span></h2>

        {menu.map(([key, icon, label]) => (
          <button
            key={key}
            className={page === key ? "nav-active" : "nav-button"}
            onClick={() => setPage(key)}
          >
            <span>{icon}</span>
            <b>{label}</b>
          </button>
        ))}

        {admin && <button
          className="nav-button"
          onClick={() => setPage("admin")}>
          🛡 Admin Paneli
        </button>}

        <button className="nav-button" onClick={logout}>
          Çıkış Yap
        </button>
      </aside>

      <div className="social-content">
        <div className="social-topbar">
          <img src={logo} alt="CAN SOCIAL" />
          <strong>CAN SOCIAL</strong>
          <span>
            @{profile.username}
            <Badge verified={verified} />
          </span>
        </div>

        {message && <p className="message">{message}</p>}

        {page === "admin" && admin ? (
          <Admin db={db} close={() => setPage("home")} />
        ) : page === "profile" || !profile.username ? (
          <section className="social-card">
            <h2>Profilim</h2>

            <img className="profile-avatar"
              src={profile.avatar_url || logo}
              alt="Profil fotoğrafı" />

            <h2>
              {profile.full_name}
              <Badge verified={verified} />
            </h2>
            <p>@{profile.username}</p>

            <form onSubmit={saveProfile}>
              <label>Profil fotoğrafı
                <input type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={e => setAvatar(e.target.files[0])} />
              </label>

              <label>Ad Soyad
                <input required maxLength="80"
                  {...field("full_name")} />
              </label>

              <label>Kullanıcı Adı
                <input required
                  pattern="[a-zA-Z0-9_.]{3,24}"
                  {...field("username")} />
              </label>

              <label>Biyografi
                <textarea maxLength="150"
                  {...field("bio")} />
              </label>

              <label>Web Sitesi
                <input type="url" maxLength="250"
                  {...field("website")} />
              </label>

              <button disabled={busy}>Profili Kaydet</button>
            </form>
          </section>
        ) : (
          <Feed
            key={session.user.id}
            db={db}
            user={session.user}
            profile={profile}
            page={page}
            setPage={setPage}
            logo={logo}
            admin={admin}
          />
        )}
      </div>
    </div>
  );
}

createRoot(document.getElementById("root")).render(<App />);
