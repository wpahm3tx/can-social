
import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { createClient } from "@supabase/supabase-js";
import Admin from "./Admin";
import Feed from "./Feed";
import "./style.css";

const db = createClient(
  "https://ljxntffslaiktvowfrhy.supabase.co",
  "sb_publishable_ocK6GDjELMi0f6qD0NrpVQ_ZkkmURzf"
);

const blank = {
  username: "",
  full_name: "",
  bio: "",
  website: "",
  avatar_url: null
};

function App() {
  const [session, S] = useState(null);
  const [loading, L] = useState(true);
  const [admin, AD] = useState(false);
  const [adminOpen, AO] = useState(false);
  const [mode, M] = useState("login");
  const [profile, P] = useState(blank);
  const [edit, E] = useState(false);
  const [msg, N] = useState("");
  const [busy, B] = useState(false);
  const [email, EM] = useState("");
  const [password, PW] = useState("");
  const [repeat, R] = useState("");
  const [name, F] = useState("");
  const [username, U] = useState("");
  const [file, Q] = useState(null);
  const [recovery, REC] = useState(false);

  useEffect(() => {
    db.auth.getSession().then(({ data, error }) => {
      if (error) N(error.message);
      S(data?.session || null);
      L(false);
    });

    const { data } = db.auth.onAuthStateChange(
      (event, currentSession) => {
        S(currentSession);
        if (event === "PASSWORD_RECOVERY") {
          PW("");
          REC(true);
        }
      }
    );

    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    let active = true;

    AD(false);
    AO(false);
    P(blank);
    E(false);

    if (!session) {
      L(false);
      return;
    }

    L(true);

    async function loadUser() {
      try {
        const result = await db
          .from("profiles")
          .select("*")
          .eq("id", session.user.id)
          .maybeSingle();

        if (!active) return;
        if (result.error) throw result.error;

        P(
          result.data || {
            ...blank,
            username:
              session.user.user_metadata?.username || "",
            full_name:
              session.user.user_metadata?.full_name ||
              session.user.user_metadata?.name ||
              ""
          }
        );

        E(!result.data);

        const role = await db.rpc("social_is_admin");

        if (active) {
          AD(!role.error && role.data === true);
        }
      } catch (error) {
        if (active) N(error.message);
      } finally {
        if (active) L(false);
      }
    }

    loadUser();

    return () => {
      active = false;
    };
  }, [session?.user.id]);

  function check(result) {
    if (result.error) throw result.error;
    return result.data;
  }

  async function act(fn) {
    B(true);
    N("");

    try {
      await fn();
    } catch (error) {
      N(error.message || "Bir hata oluştu.");
    } finally {
      B(false);
    }
  }

  async function auth(e) {
    e.preventDefault();

    await act(async () => {
      if (mode === "register") {
        if (password !== repeat) {
          throw new Error("Şifreler aynı olmalıdır.");
        }

        check(
          await db.auth.signUp({
            email,
            password,
            options: {
              data: {
                username: username.toLowerCase().trim(),
                full_name: name
              },
              emailRedirectTo: window.location.origin
            }
          })
        );

        N(
          "Kayıt isteği alındı. E-posta doğrulamanı kontrol et. Kullanıcı adın profil kaydında kesinleşir."
        );
      } else if (mode === "forgot") {
        check(
          await db.auth.resetPasswordForEmail(email, {
            redirectTo: window.location.origin
          })
        );

        N("Şifre sıfırlama bağlantısı gönderildi.");
      } else {
        check(
          await db.auth.signInWithPassword({
            email,
            password
          })
        );

        PW("");
      }
    });
  }

  async function googleLogin() {
    await act(async () => {
      check(
        await db.auth.signInWithOAuth({
          provider: "google",
          options: {
            redirectTo: window.location.origin
          }
        })
      );
    });
  }

  async function logout() {
    await act(async () => {
      check(await db.auth.signOut());

      S(null);
      P(blank);
      AD(false);
      AO(false);
      E(false);
      REC(false);
      PW("");
      R("");
      Q(null);
      M("login");
    });
  }

  async function save(e) {
    e.preventDefault();

    await act(async () => {
      let avatar = profile.avatar_url;

      if (file) {
        const types = {
          "image/jpeg": "jpg",
          "image/png": "png",
          "image/webp": "webp"
        };

        if (file.size > 5242880 || !types[file.type]) {
          throw new Error(
            "En fazla 5 MB JPG, PNG veya WEBP yükleyebilirsin."
          );
        }

        const path =
          session.user.id + "/avatar." + types[file.type];

        check(
          await db.storage
            .from("avatars")
            .upload(path, file, {
              upsert: true,
              contentType: file.type
            })
        );

        avatar =
          db.storage
            .from("avatars")
            .getPublicUrl(path).data.publicUrl +
          "?v=" +
          Date.now();
      }

      const payload = {
        id: session.user.id,
        username: profile.username.toLowerCase().trim(),
        full_name: profile.full_name,
        bio: profile.bio || "",
        website: profile.website || "",
        avatar_url: avatar
      };

      const result = await db
        .from("profiles")
        .upsert(payload)
        .select()
        .single();

      if (result.error?.code === "23505") {
        throw new Error("Bu kullanıcı adı zaten alınmış.");
      }

      P(check(result));
      Q(null);
      E(false);
      N("Profil başarıyla kaydedildi.");
    });
  }

  const field = (key) => ({
    value: profile[key] || "",
    onChange: (e) =>
      P((old) => ({
        ...old,
        [key]: e.target.value
      }))
  });

  return (
    <>
      <header>
        <strong>
          CAN<span> SOCIAL</span>
        </strong>

        {session && admin && !loading && !recovery && (
          <button onClick={() => AO(!adminOpen)}>
            {adminOpen ? "Ana Sayfa" : "Admin Paneli"}
          </button>
        )}

        {session && (
          <button
            className="ghost"
            disabled={busy}
            onClick={logout}
          >
            Çıkış Yap
          </button>
        )}
      </header>

      {session && admin && adminOpen && !loading && !recovery ? (
        <Admin db={db} close={() => AO(false)} />
      ) : (
        <>
          <main>
            <section className="intro">
              <div className="logo">
                C<span>S</span>
              </div>

              <p className="eyebrow">
                CAN SOFTWARE • SOSYAL AĞ
              </p>

              <h1>
                Sosyalleşmenin
                <br />
                <span>yeni adresi.</span>
              </h1>

              <p>
                Kendini ifade et. Kendi profilini oluştur.
              </p>
            </section>

            <section className="panel">
              {loading ? (
                <p>Yükleniyor...</p>
              ) : recovery ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();

                    act(async () => {
                      check(
                        await db.auth.updateUser({
                          password
                        })
                      );

                      REC(false);
                      PW("");
                      N("Şifren güncellendi.");
                    });
                  }}
                >
                  <h2>Yeni Şifre</h2>

                  <input
                    type="password"
                    minLength="8"
                    required
                    placeholder="Yeni şifren"
                    value={password}
                    onChange={(e) => PW(e.target.value)}
                  />

                  <button disabled={busy}>
                    Şifreyi Değiştir
                  </button>
                </form>
              ) : !session ? (
                <>
                  <h2>
                    {mode === "register"
                      ? "Hesap Oluştur"
                      : mode === "forgot"
                      ? "Şifreni Yenile"
                      : "Tekrar Hoş Geldin"}
                  </h2>

                  <form onSubmit={auth}>
                    {mode === "register" && (
                      <>
                        <label>
                          Ad Soyad
                          <input
                            required
                            maxLength="80"
                            value={name}
                            onChange={(e) =>
                              F(e.target.value)
                            }
                          />
                        </label>

                        <label>
                          Kullanıcı Adı
                          <input
                            required
                            pattern="[a-zA-Z0-9_.]{3,24}"
                            placeholder="kullaniciadi"
                            value={username}
                            onChange={(e) =>
                              U(e.target.value)
                            }
                          />
                        </label>
                      </>
                    )}

                    <label>
                      E-posta
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) =>
                          EM(e.target.value)
                        }
                      />
                    </label>

                    {mode !== "forgot" && (
                      <label>
                        Şifre
                        <input
                          type="password"
                          required
                          minLength="8"
                          value={password}
                          onChange={(e) =>
                            PW(e.target.value)
                          }
                        />
                      </label>
                    )}

                    {mode === "register" && (
                      <label>
                        Şifre Tekrar
                        <input
                          type="password"
                          required
                          value={repeat}
                          onChange={(e) =>
                            R(e.target.value)
                          }
                        />
                      </label>
                    )}

                    <button disabled={busy}>
                      {busy
                        ? "İşlem yapılıyor..."
                        : mode === "register"
                        ? "Kayıt Ol"
                        : mode === "forgot"
                        ? "Bağlantı Gönder"
                        : "Giriş Yap"}
                    </button>
                  </form>

                  {mode !== "forgot" && (
                    <button
                      className="ghost"
                      disabled={busy}
                      onClick={googleLogin}
                    >
                      Google ile Devam Et
                    </button>
                  )}

                  <div className="links">
                    <button
                      onClick={() => {
                        M(
                          mode === "login"
                            ? "register"
                            : "login"
                        );
                        N("");
                      }}
                    >
                      {mode === "login"
                        ? "Hesap Oluştur"
                        : "Girişe Dön"}
                    </button>

                    {mode === "login" && (
                      <button
                        onClick={() => {
                          M("forgot");
                          N("");
                        }}
                      >
                        Şifremi Unuttum
                      </button>
                    )}
                  </div>
                </>
              ) : edit ? (
                <form onSubmit={save}>
                  <h2>Profili Düzenle</h2>

                  <label>
                    Profil Fotoğrafı
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) =>
                        Q(e.target.files[0] || null)
                      }
                    />
                  </label>

                  <label>
                    Ad Soyad
                    <input
                      required
                      maxLength="80"
                      {...field("full_name")}
                    />
                  </label>

                  <label>
                    Kullanıcı Adı
                    <input
                      required
                      pattern="[a-zA-Z0-9_.]{3,24}"
                      {...field("username")}
                    />
                  </label>

                  <label>
                    Biyografi
                    <textarea
                      maxLength="150"
                      {...field("bio")}
                    />

                    <small>
                      {(profile.bio || "").length}/150
                    </small>
                  </label>

                  <label>
                    Web Sitesi
                    <input
                      type="url"
                      maxLength="250"
                      {...field("website")}
                    />
                  </label>

                  <button disabled={busy}>
                    Profili Kaydet
                  </button>
                </form>
              ) : (
                <>
                  <div className="profile">
                    {profile.avatar_url ? (
                      <img
                        src={profile.avatar_url}
                        alt="Profil fotoğrafı"
                      />
                    ) : (
                      <div className="avatar">
                        {profile.full_name?.[0]?.toUpperCase() ||
                          "C"}
                      </div>
                    )}

                    <div>
                      <h2>
                        {profile.full_name}
                        {profile.verified ? " ✓" : ""}
                      </h2>

                      <p>@{profile.username}</p>
                    </div>
                  </div>

                  <p className="bio">
                    {profile.bio ||
                      "Henüz biyografi eklenmedi."}
                  </p>

                  {/^https?:\/\//i.test(
                    profile.website || ""
                  ) && (
                    <a
                      href={profile.website}
                      rel="noopener noreferrer"
                      target="_blank"
                    >
                      {profile.website}
                    </a>
                  )}

                  <button onClick={() => E(true)}>
                    Profili Düzenle
                  </button>
                </>
              )}

              {msg && (
                <p role="status" className="message">
                  {msg}
                </p>
              )}
            </section>
          </main>

          {session && !edit && !recovery && !loading && (
            <Feed db={db} user={session.user} />
          )}
        </>
      )}

      <footer>
        © 2026 CAN SOFTWARE • CAN SOCIAL
      </footer>
    </>
  );
}

createRoot(document.getElementById("root")).render(
  <App />
);
