
import React, { useRef,
  useEffect,
  useState
} from "react";

import { createRoot } from "react-dom/client";
import { createClient } from "@supabase/supabase-js";

// ==========================================
// V7.0 SISTEMLERI
// ==========================================

import V7Admin from "./V7Admin.jsx";
import V7Settings from "./V7Settings.jsx";
import V7System from "./V7System.jsx";
import V8Integration from "./V8Integration.jsx";
import Highlights, { AddToHighlight } from "./Highlights.jsx";

import BotBadge from "./BotBadge.jsx";
import OnlineStatus from "./OnlineStatus.jsx";
import ProfileCover from "./ProfileCover.jsx";
import FollowButton from "./FollowButton.jsx";
import BlockButton from "./BlockButton.jsx";

import { StoryAudience } from "./CloseFriends.jsx";
import { MFAGate } from "./Security.jsx";

// ==========================================
// MESAJLASMA VE MEDYA
// ==========================================

import Messages from "./Messages.jsx";
import MusicLocal from "./MusicLocal.jsx";
import WhatsApp from "./WhatsApp.jsx";
import InstallApp from "./InstallApp.jsx";
import Live from "./Live.jsx";

// ==========================================
// LEGAL CENTER
// ==========================================

import LegalCenter from "./LegalCenter.jsx";
import LegalAdmin from "./LegalAdmin.jsx";
import LegalGate from "./LegalGate.jsx";
import CookieConsent from "./CookieConsent.jsx";

import Wallet from "./Wallet.jsx";
import Ranking from "./Ranking.jsx";
import AgencyManager from "./AgencyManager.jsx";
import AgencyApplications from "./AgencyApplications.jsx";
import AgencyNotifications from "./AgencyNotifications.jsx";
import AgencyBadge from "./AgencyBadge.jsx";
import FinanceAdmin from "./FinanceAdmin.jsx";
import FounderCoinManager from "./FounderCoinManager.jsx";
import GlobalGiftBanner from "./GlobalGiftBanner.jsx";

// ==========================================
// LOGO VE TASARIM
// ==========================================

import logo from "../Uluyan Kurt ve Kızıl Dünya Logo.png";

import "./style.css";
import "./V7.css";
import "./LegalCenter.css";
import "./V8Finance.css";


// ==========================================
// CAN SOCIAL V7.0
// LIVE & FINANCE BETA
// CAN SOFTWARE OFFICIAL
// FOUNDER: AHMET UTKU CAN
// ==========================================

const VERSION = "8.0.0 BETA";

const db = createClient(

  "https://ljxntffslaiktvowfrhy.supabase.co",

  "sb_publishable_ocK6GDjELMi0f6qD0NrpVQ_ZkkmURzf"

);


function check(result) {

  if (result.error) {
    throw result.error;
  }

  return result.data;

}


// ==========================================
// PROFIL FOTOGRAFI
// ==========================================

function Avatar({ person, size = 44 }) {

  return (

    <img

      className="avatar"

      src={person?.avatar_url || logo}

      width={size}

      height={size}

      alt=""

      style={{

        objectFit: "cover",

        borderRadius: "50%"

      }}

      onError={e => {

        if (e.currentTarget.src !== logo) {

          e.currentTarget.src = logo;

        }

      }}

    />

  );

}


// ==========================================
// KULLANICI ADI VE OTO HESAP
// ==========================================

function Name({ person }) {

  return (

    <span className="account-name">

      <strong>

        @{person?.username || "kullanici"}

      </strong>

      {person?.id && (

        <BotBadge

          db={db}

          userId={person.id}

        />

      )}
      {person?.id && <AgencyBadge db={db} userId={person.id} compact />}

    </span>

  );

}


// ==========================================
// GIRIS VE KAYIT EKRANI
// ==========================================

function Auth() {

  const [register, setRegister] =
    useState(false);

  const [email, setEmail] =
    useState("");

  const [password, setPassword] =
    useState("");

  const [username, setUsername] =
    useState("");

  const [notice, setNotice] =
    useState("");

  const [busy, setBusy] =
    useState(false);

  const [legalOpen, setLegalOpen] =
    useState(false);

  const [documents, setDocuments] =
    useState([]);

  const [termsChecked, setTermsChecked] =
    useState(false);

  const [docsLoading, setDocsLoading] =
    useState(true);

  const [docsError, setDocsError] =
    useState("");


  useEffect(() => {

    let active = true;

    async function loadDocuments() {

      try {

        const result = await db

          .from("social_legal_documents")

          .select(
            "id,title,version,document_type"
          )

          .eq("active", true)

          .in(
            "document_type",
            ["terms", "kvkk"]
          );

        if (result.error) {

          throw result.error;

        }

        if (active) {

          setDocuments(result.data || []);

          setDocsError("");

        }

      } catch (e) {

        if (active) {

          setDocsError(e.message);

        }

      } finally {

        if (active) {

          setDocsLoading(false);

        }

      }

    }

    loadDocuments();

    return () => {

      active = false;

    };

  }, []);


  const terms = documents.find(

    doc => doc.document_type === "terms"

  );

  const kvkk = documents.find(

    doc => doc.document_type === "kvkk"

  );


  async function submit(e) {

    e.preventDefault();

    if (busy) return;

    setBusy(true);

    setNotice("");

    try {

      if (register) {

        if (docsLoading || docsError) {

          throw new Error(

            "Yasal belgeler kontrol edilemedi."

          );

        }


        const name = username

          .trim()

          .toLowerCase();


        if (!/^[a-z0-9_.]{3,24}$/.test(name)) {

          throw new Error(

            "Kullanıcı adı 3-24 karakter olmalıdır."

          );

        }


        if (terms && !termsChecked) {

          throw new Error(

            "Kullanım koşullarını kabul etmelisiniz."

          );

        }


        if (

          new TextEncoder()

            .encode(password).length > 72

        ) {

          throw new Error(

            "Parola 72 bayttan uzun olamaz."

          );

        }


        check(await db.auth.signUp({

          email: email.trim(),

          password,

          options: {

            data: {

              username: name

            }

          }

        }));


        setNotice(

          "Kayıt tamamlandı. Gerekirse e-posta adresinizi doğrulayın."

        );


      } else {

        check(

          await db.auth.signInWithPassword({

            email: email.trim(),

            password

          })

        );

      }


    } catch (e) {

      setNotice(e.message);

    } finally {

      setBusy(false);

    }

  }


  async function resetPassword() {

    if (busy) return;

    if (!email.trim()) {

      setNotice(
        "E-posta adresinizi girin."
      );

      return;

    }

    setBusy(true);

    setNotice("");

    try {

      check(

        await db.auth.resetPasswordForEmail(

          email.trim(),

          {

            redirectTo:
              window.location.origin

          }

        )

      );


      setNotice(

        "Hesap mevcutsa şifre sıfırlama bağlantısı gönderilecektir."

      );


    } catch (e) {

      setNotice(e.message);

    } finally {

      setBusy(false);

    }

  }


  if (legalOpen) {

    return (

      <div style={{

        minHeight: "100vh",

        background: "#09090d",

        padding: "15px"

      }}>

        <LegalCenter

          db={db}

          user={null}

          onClose={() =>

            setLegalOpen(false)

          }

        />

      </div>

    );

  }


  return (

    <div className="auth-page">

      <div className="auth-card">

        <img

          className="auth-logo"

          src={logo}

          alt="CAN SOCIAL"

        />

        <h1>CAN SOCIAL</h1>

        <p>Türkiye'den Dünyaya</p>


        <form onSubmit={submit}>

          {register && (

            <input

              placeholder="Kullanıcı adı"

              value={username}

              minLength={3}

              maxLength={24}

              required

              onChange={e =>

                setUsername(

                  e.target.value.toLowerCase()

                )

              }

            />

          )}


          <input

            type="email"

            placeholder="E-posta"

            autoComplete="email"

            value={email}

            required

            onChange={e =>

              setEmail(e.target.value)

            }

          />


          <input

            type="password"

            placeholder="Şifre"

            autoComplete={

              register

                ? "new-password"

                : "current-password"

            }

            value={password}

            minLength={6}

            required

            onChange={e =>

              setPassword(e.target.value)

            }

          />


          {register && docsError && (

            <p className="legal-error">

              {docsError}

            </p>

          )}


          {register && kvkk && (

            <button

              type="button"

              className="ghost"

              onClick={() =>

                setLegalOpen(true)

              }

            >

              KVKK Aydınlatma Metni

            </button>

          )}


          {register && terms && (

            <>

              <button

                type="button"

                className="ghost"

                onClick={() =>

                  setLegalOpen(true)

                }

              >

                Kullanım Koşullarını İncele

              </button>


              <label className="legal-switch">

                <span>

                  Kullanım Koşullarını kabul ediyorum.

                </span>

                <input

                  type="checkbox"

                  required

                  checked={termsChecked}

                  onChange={e =>

                    setTermsChecked(

                      e.target.checked

                    )

                  }

                />

              </label>

            </>

          )}


          <button

            type="submit"

            disabled={

              busy ||

              (

                register &&

                (

                  docsLoading ||

                  Boolean(docsError) ||

                  (terms && !termsChecked)

                )

              )

            }

          >

            {

              busy

                ? "İşleniyor..."

                : register

                  ? "Kayıt Ol"

                  : "Giriş Yap"

            }

          </button>

        </form>


        <button

          className="ghost"

          disabled={busy}

          onClick={() => {

            setRegister(!register);

            setNotice("");

            setTermsChecked(false);

          }}

        >

          {

            register

              ? "Zaten hesabın var mı? Giriş Yap"

              : "Hesabın yok mu? Kayıt Ol"

          }

        </button>


        {!register && (

          <button

            className="plain"

            disabled={busy}

            onClick={resetPassword}

          >

            Şifremi Unuttum

          </button>

        )}


        {notice && (

          <p className="message">

            {notice}

          </p>

        )}


        <button

          className="ghost"

          onClick={() =>

            setLegalOpen(true)

          }

        >

          🛡️ Yasal Bilgilendirme Merkezi

        </button>


        <InstallApp />

        <WhatsApp db={db} />


        <footer>

          CAN SOFTWARE © 2026

          <br />

          V{VERSION}

        </footer>

      </div>

    </div>

  );

}


// ==========================================
// PROFIL DUZENLEME
// ==========================================

function ProfileEditor({

  user,

  profile,

  reload

}) {

  const [username, setUsername] =

    useState(profile?.username || "");


  const [bio, setBio] =

    useState(profile?.bio || "");


  const [notice, setNotice] =

    useState("");


  const [busy, setBusy] =

    useState(false);

  const [cropSource, setCropSource] = useState("");
  const [cropFile, setCropFile] = useState(null);
  const [cropZoom, setCropZoom] = useState(1);
  const [cropX, setCropX] = useStat  function handleAvatarSelect(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || busy) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 5242880 || !file.size) {
      setNotice("JPG, PNG veya WebP seçin (en fazla 5 MB).");
      return;
    }
    setCropFile(file);
    setCropSource(URL.createObjectURL(file));
    setCropZoom(1);
    setCropX(0);
    setCropY(0);
    setNotice("");
  }

  function closeAvatarCrop() {
    setCropSource("");
    setCropFile(null);
    setCropZoom(1);
    setCropX(0);
    setCropY(0);
  }

  async function saveAvatarCrop() {
    if (!cropSource || !cropFile || busy) return;
    setBusy(true);
    setNotice("");
    try {
      const image = await new Promise((resolve, reject) => {
        const element = new Image();
        element.onload = () => resolve(element);
        element.onerror = () => reject(new Error("Fotoğraf açılamadı."));
        element.src = cropSource;
      });
      const width = image.naturalWidth;
      const height = image.naturalHeight;
      const base = Math.min(width, height);
      const sourceSize = base / cropZoom;
      const maxX = Math.max(0, width - sourceSize);
      const maxY = Math.max(0, height - sourceSize);
      const sx = maxX * ((cropX + 100) / 200);
      const sy = maxY * ((cropY + 100) / 200);
      const canvas = document.createElement("canvas");
      canvas.width = 512;
      canvas.height = 512;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Fotoğraf kırpma başlatılamadı.");
      context.drawImage(image, sx, sy, sourceSize, sourceSize, 0, 0, 512, 512);
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
      if (!blob) throw new Error("Kırpılmış fotoğraf oluşturulamadı.");
      const path = user.id + "/" + crypto.randomUUID() + ".png";
      check(await db.storage.from("avatars").upload(path, blob, { contentType: "image/png", upsert: false }));
      const url = db.storage.from("avatars").getPublicUrl(path).data.publicUrl;
      check(await db.from("profiles").update({ avatar_url: url }).eq("id", user.id).select("id").single());
      closeAvatarCrop();
      setNotice("Profil fotoğrafı kırpıldı ve güncellendi.");
      await reload();
    } catch (error) {
      setNotice(error.message || "Profil fotoğrafı güncellenemedi.");
    } finally {
      setBusy(false);
    }
  }rs").getPublicUrl(path).data.publicUrl;
      check(await db.from("profiles").update({avatar_url:url}).eq("id",user.id).select("id").single());
      setNotice("Profil fotoğrafı güncellendi.");
      await reload();
    } catch (error) {
      setNotice(error.message || "Profil fotoğrafı güncellenemedi.");
    } finally {
      setBusy(false);
    }
  }

  async function save(e) {

    e.preventDefault();

    if (busy) return;

    setBusy(true);

    setNotice("");

    try {

      const name = username

        .trim()

        .toLowerCase();


      if (!/^[a-z0-9_.]{3,24}$/.test(name)) {

        throw new Error(

          "Geçersiz kullanıcı adı."

        );

      }


      check(

        await db

          .from("profiles")

          .upsert({

            id: user.id,

            username: name,

            bio: bio.trim().slice(0, 150)

          })

      );


      setNotice(

        "Profil kaydedildi."

      );


      await reload();


    } catch (e) {

      setNotice(e.message);

    } finally {

      setBusy(false);

    }

  }


  return (

    <form

      className="card cs7-settings"

      onSubmit={save}

    >

      <h2>Profili Düzenle</h2>
      <Avatar person={profile} size={90} />
      <label>Profil fotoğrafını değiştir
        <input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={handleAvatarSelect} />
      </label>

      {cropSource && (
        <section className="cs8-avatar-crop" style={{margin:"14px 0",padding:14,border:"1px solid #773030",borderRadius:14,background:"#151116"}}>
          <h3 style={{marginTop:0,color:"#ff7777"}}>Profil Fotoğrafını Kırp</h3>
          <p className="muted">Kare profil fotoğrafında görünecek alanı ayarla.</p>
          <div style={{width:220,height:220,maxWidth:"100%",margin:"0 auto 14px",overflow:"hidden",borderRadius:"50%",border:"3px solid #d43b3b",background:"#080808"}}>
            <img src={cropSource} alt="Profil fotoğrafı kırpma önizlemesi" style={{width:"100%",height:"100%",objectFit:"cover",objectPosition:`${50 + cropX / 2}% ${50 + cropY / 2}%`,transform:`scale(${cropZoom})`}} />
          </div>
          <label>Yakınlaştırma: {cropZoom.toFixed(1)}x
            <input type="range" min="1" max="3" step="0.05" value={cropZoom} onChange={(event) => setCropZoom(Number(event.target.value))} style={{width:"100%"}} />
          </label>
          <label>Yatay konum
            <input type="range" min="-100" max="100" step="1" value={cropX} onChange={(event) => setCropX(Number(event.target.value))} style={{width:"100%"}} />
          </label>
          <label>Dikey konum
            <input type="range" min="-100" max="100" step="1" value={cropY} onChange={(event) => setCropY(Number(event.target.value))} style={{width:"100%"}} />
          </label>
          <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
            <button type="button" disabled={busy} onClick={saveAvatarCrop}>{busy ? "Kaydediliyor..." : "Kırp ve Kaydet"}</button>
            <button type="button" className="ghost" disabled={busy} onClick={closeAvatarCrop}>İptal</button>
          </div>
        </section>
      )}

      <input

        value={username}

        required

        minLength={3}

        maxLength={24}

        placeholder="Kullanıcı adı"

        onChange={e =>

          setUsername(

            e.target.value.toLowerCase()

          )

        }

      />


      <textarea

        value={bio}

        maxLength={150}

        placeholder="Biyografi"

        onChange={e =>

          setBio(e.target.value)

        }

      />


      <small>

        {bio.length}/150

      </small>


      <button disabled={busy}>

        {

          busy

            ? "Kaydediliyor..."

            : "Profili Kaydet"

        }

      </button>


      {notice && (

        <p>{notice}</p>

      )}

    </form>

  );

}


// ==========================================
// GONDERI HIKAYE REELS OLUSTURMA
// ==========================================

function Composer({

  user,

  reload

}) {

  const [body, setBody] =
    useState("");

  const [kind, setKind] =
    useState("post");

  const [audience, setAudience] =
    useState("everyone");

  const [file, setFile] =
    useState(null);

  const [fileKey, setFileKey] =
    useState(0);

  const [music, setMusic] =
    useState(null);

  const [musicOpen, setMusicOpen] =
    useState(false);

  const [notice, setNotice] =
    useState("");

  const [busy, setBusy] =
    useState(false);


  async function publish() {

    if (busy) return;


    if (!body.trim() && !file) {

      setNotice(

        "Bir metin, fotoğraf veya video ekleyin."

      );

      return;

    }


    setBusy(true);

    setNotice("");


    let mediaPath = null;

    let committed = false;

    let uploaded = false;


    try {


      if (kind === "reel" && !file) {

        throw new Error(

          "Reels için video seçmelisiniz."

        );

      }


      if (file) {


        if (file.size > 20 * 1024 * 1024) {

          throw new Error(

            "Dosya en fazla 20 MB olabilir."

          );

        }


        const isImage =

          file.type.startsWith("image/");


        const isVideo =

          file.type.startsWith("video/");


        if (!isImage && !isVideo) {

          throw new Error(

            "Fotoğraf veya video seçin."

          );

        }


        if (kind === "reel" && !isVideo) {

          throw new Error(

            "Reels için video seçmelisiniz."

          );

        }


        const ext = (

          file.name.split(".").pop() || "bin"

        ).replace(/[^a-zA-Z0-9]/g, "");


        mediaPath =

          user.id +

          "/" +

          crypto.randomUUID() +

          "." +

          ext;


        check(

          await db.storage

            .from("social-media")

            .upload(

              mediaPath,

              file,

              {

                contentType: file.type,

                upsert: false

              }

            )

        );


        uploaded = true;

      }


      const post = {

        user_id: user.id,

        body: body.trim(),

        kind,

        audience:

          kind === "story"

            ? audience

            : "everyone",

        expires_at:

          kind === "story"

            ? new Date(

                Date.now() + 86400000

              ).toISOString()

            : null,

        media_path: mediaPath,

        media_type:

          file?.type.startsWith("video/")

            ? "video"

            : file

              ? "image"

              : null

      };


      if (music?.type === "library") {

        post.music_id = music.id;

        post.music_start = music.start || 0;

        post.music_duration = music.duration || 30;

      } else if (music?.type === "youtube") {

        post.youtube_id =

          music.youtube_id || music.id;

      }


      check(

        await db

          .from("social_posts")

          .insert(post)

      );


      committed = true;


      setBody("");

      setFile(null);

      setFileKey(old => old + 1);

      setMusic(null);

      setMusicOpen(false);


      setNotice(

        "İçerik başarıyla paylaşıldı."

      );


      await reload();


    } catch (e) {


      if (

        mediaPath &&

        uploaded &&

        !committed

      ) {

        await db.storage

          .from("social-media")

          .remove([mediaPath]);

      }


      setNotice(e.message);


    } finally {

      setBusy(false);

    }

  }


  return (

    <section className="card composer">

      <h2>Yeni Paylaşım</h2>


      <div className="actions">

        {[

          ["post", "Gönderi"],

          ["story", "Hikâye"],

          ["reel", "Reels"]

        ].map(([id, label]) => (

          <button

            key={id}

            disabled={busy}

            className={

              kind === id

                ? ""

                : "ghost"

            }

            onClick={() => {

              setKind(id);


              if (

                id === "reel" &&

                file &&

                !file.type.startsWith("video/")

              ) {

                setFile(null);

                setFileKey(

                  old => old + 1

                );

              }

            }}

          >

            {label}

          </button>

        ))}

      </div>


      <textarea

        placeholder="Bugün neler oluyor?"

        value={body}

        maxLength={5000}

        disabled={busy}

        onChange={e =>

          setBody(e.target.value)

        }

      />

      <label className="sr-only">
      </label>


      <input

        value={username}

        required

        minLength={3}

        maxLength={24}

        placeholder="Kullanıcı adı"

        onChange={e =>

          setUsername(

            e.target.value.toLowerCase()

          )

        }

      />


      <textarea

        value={bio}

        maxLength={150}

        placeholder="Biyografi"

        onChange={e =>

          setBio(e.target.value)

        }

      />


      <small>

        {bio.length}/150

      </small>


      <button disabled={busy}>

        {

          busy

            ? "Kaydediliyor..."

            : "Profili Kaydet"

        }

      </button>


      {notice && (

        <p>{notice}</p>

      )}

    </form>

  );

}


// ==========================================
// GONDERI HIKAYE REELS OLUSTURMA
// ==========================================

function Composer({

  user,

  reload

}) {

  const [body, setBody] =
    useState("");

  const [kind, setKind] =
    useState("post");

  const [audience, setAudience] =
    useState("everyone");

  const [file, setFile] =
    useState(null);

  const [fileKey, setFileKey] =
    useState(0);

  const [music, setMusic] =
    useState(null);

  const [musicOpen, setMusicOpen] =
    useState(false);

  const [notice, setNotice] =
    useState("");

  const [busy, setBusy] =
    useState(false);


  async function publish() {

    if (busy) return;


    if (!body.trim() && !file) {

      setNotice(

        "Bir metin, fotoğraf veya video ekleyin."

      );

      return;

    }


    setBusy(true);

    setNotice("");


    let mediaPath = null;

    let committed = false;

    let uploaded = false;


    try {


      if (kind === "reel" && !file) {

        throw new Error(

          "Reels için video seçmelisiniz."

        );

      }


      if (file) {


        if (file.size > 20 * 1024 * 1024) {

          throw new Error(

            "Dosya en fazla 20 MB olabilir."

          );

        }


        const isImage =

          file.type.startsWith("image/");


        const isVideo =

          file.type.startsWith("video/");


        if (!isImage && !isVideo) {

          throw new Error(

            "Fotoğraf veya video seçin."

          );

        }


        if (kind === "reel" && !isVideo) {

          throw new Error(

            "Reels için video seçmelisiniz."

          );

        }


        const ext = (

          file.name.split(".").pop() || "bin"

        ).replace(/[^a-zA-Z0-9]/g, "");


        mediaPath =

          user.id +

          "/" +

          crypto.randomUUID() +

          "." +

          ext;


        check(

          await db.storage

            .from("social-media")

            .upload(

              mediaPath,

              file,

              {

                contentType: file.type,

                upsert: false

              }

            )

        );


        uploaded = true;

      }


      const post = {

        user_id: user.id,

        body: body.trim(),

        kind,

        audience:

          kind === "story"

            ? audience

            : "everyone",

        expires_at:

          kind === "story"

            ? new Date(

                Date.now() + 86400000

              ).toISOString()

            : null,

        media_path: mediaPath,

        media_type:

          file?.type.startsWith("video/")

            ? "video"

            : file

              ? "image"

              : null

      };


      if (music?.type === "library") {

        post.music_id = music.id;

        post.music_start = music.start || 0;

        post.music_duration = music.duration || 30;

      } else if (music?.type === "youtube") {

        post.youtube_id =

          music.videoId || music.youtube_id || music.id;

      }


      check(

        await db

          .from("social_posts")

          .insert(post)

      );


      committed = true;


      setBody("");

      setFile(null);

      setFileKey(old => old + 1);

      setMusic(null);

      setMusicOpen(false);


      setNotice(

        "İçerik başarıyla paylaşıldı."

      );


      await reload();


    } catch (e) {


      if (

        mediaPath &&

        uploaded &&

        !committed

      ) {

        await db.storage

          .from("social-media")

          .remove([mediaPath]);

      }


      setNotice(e.message);


    } finally {

      setBusy(false);

    }

  }


  return (

    <section className="card composer">

      <h2>Yeni Paylaşım</h2>


      <div className="actions">

        {[

          ["post", "Gönderi"],

          ["story", "Hikâye"],

          ["reel", "Reels"]

        ].map(([id, label]) => (

          <button

            key={id}

            disabled={busy}

            className={

              kind === id

                ? ""

                : "ghost"

            }

            onClick={() => {

              setKind(id);


              if (

                id === "reel" &&

                file &&

                !file.type.startsWith("video/")

              ) {

                setFile(null);

                setFileKey(

                  old => old + 1

                );

              }

            }}

          >

            {label}

          </button>

        ))}

      </div>


      <textarea

        placeholder="Bugün neler oluyor?"

        value={body}

        maxLength={5000}

        disabled={busy}

        onChange={e =>

          setBody(e.target.value)

        }

      />


      <input

        key={fileKey}

        type="file"

        disabled={busy}

        accept={

          kind === "reel"

            ? "video/*"

            : "image/*,video/*"

        }

        onChange={e =>

          setFile(

            e.target.files?.[0] || null

          )

        }

      />


      <small>

        Fotoğraf ve video sınırı: 20 MB

      </small>


      {file && (

        <p>

          Seçilen dosya: {file.name}

        </p>

      )}


      {kind === "story" && (

        <StoryAudience

          audience={audience}

          setAudience={setAudience}

        />

      )}


      <button

        className="ghost"

        disabled={busy}

        onClick={() =>

          setMusicOpen(!musicOpen)

        }

      >

        🎵 {music?.title || "Müzik Ekle"}

      </button>


      {music && (

        <button

          className="ghost"

          disabled={busy}

          onClick={() =>

            setMusic(null)

          }

        >

          Müziği Kaldır

        </button>

      )}


      {musicOpen && (

        <MusicLocal

          db={db}

          user={user}

          onSelect={item => {

            setMusic(item);

            setMusicOpen(false);

          }}

          onClose={() =>

            setMusicOpen(false)

          }

        />

      )}


      <button

        disabled={busy}

        onClick={publish}

      >

        {

          busy

            ? "Paylaşılıyor..."

            : "Paylaş"

        }

      </button>


      {notice && (

        <p className="message">

          {notice}

        </p>

      )}

    </section>

  );

}


// ==========================================
// MEDYA GORUNTULEME
// ==========================================

function PostMusic({post}) {
  const [track,setTrack]=useState(null);
  const [notice,setNotice]=useState("");
  const [playing,setPlaying]=useState(false);
  const audioRef=useRef(null);
  const start=Math.max(0,Number(post.music_start)||0);
  const duration=Math.min(60,Math.max(1,Number(post.music_duration)||30));
  useEffect(()=>{
    let active=true;
    setTrack(null);setNotice("");setPlaying(false);
    if(!post.music_id&&!post.music_path)return;
    async function load(){
      try{
        let song, bucket;
        if(post.music_id){
          const result=await db.from("social_music").select("title,artist,audio_path,duration").eq("id",post.music_id).eq("published",true).single();
          if(result.error)throw result.error;
          song=result.data;bucket="music-library";
        }else{song={title:"Gönderi müziği",audio_path:post.music_path};bucket="social-media";}
        if(!song?.audio_path)throw new Error("Ses dosyası bulunamadı.");
        const result=await db.storage.from(bucket).createSignedUrl(song.audio_path,3600);
        if(result.error||!result.data?.signedUrl)throw result.error||new Error("Ses bağlantısı alınamadı.");
        if(active)setTrack({...song,url:result.data.signedUrl});
      }catch(e){if(active)setNotice("Müzik açılamadı: "+e.message);}
    }
    load();
    return()=>{active=false;};
  },[post.id,post.music_id,post.music_path]);
  async function play(){
    const audio=audioRef.current;
    if(!audio)return;
    if(!audio.paused){audio.pause();return;}
    try{
      setNotice("");
      const from=Number.isFinite(audio.duration)?Math.min(start,Math.max(0,audio.duration-0.1)):start;
      audio.currentTime=from;
      await audio.play();
    }catch(e){setNotice("Müzik oynatılamadı: "+e.message);}
  }
  const yt=/^[A-Za-z0-9_-]{11}$/.test(post.youtube_id||"")?post.youtube_id:null;
  if(!post.music_id&&!post.music_path&&!yt)return null;
  return <section className="post-music" style={{display:"grid",gap:8,margin:"8px 0"}}>
    {track&&<><strong>♫ {track.title}{track.artist?" — "+track.artist:""}</strong>
      <audio ref={audioRef} src={track.url} preload="metadata" playsInline onPlay={()=>setPlaying(true)} onPause={()=>setPlaying(false)} onEnded={()=>setPlaying(false)} onError={()=>setNotice("Ses dosyası oynatılamadı.")} onTimeUpdate={e=>{const a=e.currentTarget;if(a.currentTime>=start+duration){a.pause();a.currentTime=start;}}}/>
      <button type="button" className="ghost" onClick={play}>{playing?"Ⅱ Müziği durdur":"▶ Müziği dinle"} · {duration} sn</button>
    </>}
    {!track&&!notice&&(post.music_id||post.music_path)&&<small>Müzik hazırlanıyor...</small>}
    {notice&&<small role="status">{notice}</small>}
    {yt&&<><iframe title="YouTube videosu" src={"https://www.youtube-nocookie.com/embed/"+yt} loading="lazy" allow="encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" style={{width:"100%",aspectRatio:"16/9",border:0,borderRadius:10}}/><a href={"https://www.youtube.com/watch?v="+yt} target="_blank" rel="noopener noreferrer">YouTube'da aç</a></>}
  </section>;
}

function Media({post}) {
  const [url,setUrl]=useState("");
  const [error,setError]=useState("");
  useEffect(()=>{
    let active=true;
    setUrl("");setError("");
    if(!post.media_path)return;
    async function load(){
      const result=await db.storage.from("social-media").createSignedUrl(post.media_path,120);
      if(!active)return;
      if(result.error){setUrl("");setError("Medya görüntülenemiyor.");}
      else{setError("");setUrl(result.data.signedUrl);}
    }
    load();
    const timer=setInterval(load,100000);
    return()=>{active=false;clearInterval(timer);};
  },[post.media_path]);
  return <>
    {error&&<p className="muted">{error}</p>}
    {url&&(post.media_type==="video"?<video className="post-media" src={url} controls playsInline preload="metadata"/>:<img className="post-media" src={url} alt="Gönderi" loading="lazy"/>)}
    <PostMusic key={post.id} post={post}/>
  </>;
}

// ==========================================
// GONDERI BEGENI VE YORUM
// ==========================================

function Post({

  post,

  user,

  person,

  people,

  reload,

  openProfile

}) {

  const [comments, setComments] =
    useState([]);

  const [comment, setComment] =
    useState("");

  const [likes, setLikes] =
    useState(0);

  const [liked, setLiked] =
    useState(false);

  const [showComments, setShowComments] =
    useState(false);

  const [notice, setNotice] =
    useState("");

  const [busy, setBusy] =
    useState(false);


  async function load() {

    try {

      const [a, b, c] =

        await Promise.all([

          db.from("social_likes")

            .select("*", {

              count: "exact",

              head: true

            })

            .eq("post_id", post.id),


          db.from("social_likes")

            .select("user_id")

            .eq("post_id", post.id)

            .eq("user_id", user.id)

            .maybeSingle(),


          db.from("social_comments")

            .select("*")

            .eq("post_id", post.id)

            .order("created_at")

        ]);


      if (a.error) throw a.error;

      if (b.error) throw b.error;

      if (c.error) throw c.error;


      setLikes(a.count || 0);

      setLiked(Boolean(b.data));

      setComments(c.data || []);


    } catch (e) {

      setNotice(e.message);

    }

  }


  useEffect(() => {

    load();

  }, [

    post.id,

    user.id

  ]);


  async function toggleLike() {

    if (busy) return;

    setBusy(true);

    setNotice("");


    try {


      if (liked) {

        check(

          await db

            .from("social_likes")

            .delete()

            .eq("post_id", post.id)

            .eq("user_id", user.id)

        );


      } else {

        check(

          await db

            .from("social_likes")

            .insert({

              post_id: post.id,

              user_id: user.id

            })

        );

      }


      await load();


    } catch (e) {

      setNotice(e.message);

    } finally {

      setBusy(false);

    }

  }


  async function addComment(e) {

    e.preventDefault();


    if (!comment.trim() || busy) {

      return;

    }


    setBusy(true);

    setNotice("");


    try {

      check(

        await db

          .from("social_comments")

          .insert({

            post_id: post.id,

            user_id: user.id,

            body: comment.trim()

          })

      );


      setComment("");


      await load();


    } catch (e) {

      setNotice(e.message);

    } finally {

      setBusy(false);

    }

  }


  async function remove() {

    if (

      post.user_id !== user.id ||

      busy

    ) return;


    if (!window.confirm(

      "Bu içerik silinsin mi?"

    )) return;


    setBusy(true);


    try {


      check(

        await db

          .from("social_posts")

          .delete()

          .eq("id", post.id)

          .eq("user_id", user.id)

      );


      if (post.media_path) {

        const result = await db.storage

          .from("social-media")

          .remove([post.media_path]);


        if (result.error) {

          console.warn(

            result.error.message

          );

        }

      }


      await reload();


    } catch (e) {

      setNotice(e.message);

    } finally {

      setBusy(false);

    }

  }


  async function share() {

    try {

      await navigator.clipboard.writeText(

        location.origin +

        "/?post=" +

        post.id

      );


      setNotice(

        "Bağlantı kopyalandı."

      );


    } catch {

      setNotice(

        "Bağlantı kopyalanamadı."

      );

    }

  }


  return (

    <article className="card post">


      <div className="post-header">

        <button

          className="plain user-row"

          onClick={() =>

            openProfile(post.user_id)

          }

        >

          <Avatar person={person} />

          <Name person={person} />

        </button>


        {post.user_id === user.id && (

          <button

            className="ghost"

            disabled={busy}

            onClick={remove}

          >

            Sil

          </button>

        )}

      </div>


      <small className="muted">

        {new Date(post.created_at)

          .toLocaleString("tr-TR")}

      </small>


      {post.audience === "close_friends" && (

        <small className="cs7-close-friends-label">

          🟢 Yakın Arkadaşlar

        </small>

      )}


      <p className="post-body">

        {post.body}

      </p>


      <Media post={post} />


      <div className="actions">

        <button

          className="ghost"

          disabled={busy}

          onClick={toggleLike}

        >

          {liked ? "❤️" : "♡"} {likes}

        </button>


        <button

          className="ghost"

          onClick={() =>

            setShowComments(!showComments)

          }

        >

          💬 {comments.length}

        </button>


        <button

          className="ghost"

          onClick={share}

        >

          Paylaş

        </button>

      </div>


      {showComments && (

        <div className="comments">


          {comments.map(c => (

            <div

              className="comment"

              key={c.id}

            >

              <Name

                person={people[c.user_id]}

              />

              <p>{c.body}</p>

            </div>

          ))}


          <form

            className="actions"

            onSubmit={addComment}

          >

            <input

              value={comment}

              placeholder="Yorum yaz..."

              maxLength={1000}

              onChange={e =>

                setComment(e.target.value)

              }

            />


            <button disabled={busy}>

              Gönder

            </button>

          </form>

        </div>

      )}


      {notice && (

        <p className="message">

          {notice}

        </p>

      )}

    </article>

  );

}


// ==========================================
// ANA UYGULAMA
// ==========================================

function Dashboard({ session }) {

  const user = session.user;


  const [page, setPage] =
    useState("home");

  const [people, setPeople] =
    useState({});

  const [posts, setPosts] =
    useState([]);

  const [profileId, setProfileId] =
    useState(user.id);


  // YONETICI YETKILERI

  const [admin, setAdmin] =
    useState(false);

  const [legalAdmin, setLegalAdmin] =
    useState(false);

  const [founder, setFounder] = useState(false);
  const [requestedLive, setRequestedLive] = useState(null);
  const [agencyUnread, setAgencyUnread] = useState(0);
  useEffect(() => {
    let active = true;
    let running = false;
    async function refreshInvites() {
      if (running || !active || document.visibilityState !== "visible") return;
      running = true;
      try {
        const {data,error} = await db.rpc("social_v8_agency_notifications");
        if (active && !error && Array.isArray(data)) setAgencyUnread(data.filter(x => x.unread === true).length);
      } finally { running = false; }
    }
    refreshInvites().catch(console.error);
    const timer = setInterval(() => refreshInvites().catch(console.error), 15000);
    const visible = () => refreshInvites().catch(console.error);
    document.addEventListener("visibilitychange", visible);
    return () => { active = false; clearInterval(timer); document.removeEventListener("visibilitychange", visible); };
  }, [user.id]);


  // SAYFA AYARLARI

  const [search, setSearch] =
    useState("");

  const [editing, setEditing] =
    useState(false);

  const [story, setStory] =
    useState(null);

  const [notice, setNotice] =
    useState("");

  const [loading, setLoading] =
    useState(true);

  const [messageTarget, setMessageTarget] =
    useState("");

  const [privacyVersion, setPrivacyVersion] =
    useState(0);


  // ========================================
  // UYGULAMA VERILERI
  // ========================================

  async function load() {

    try {

      const [p, f, a, l, founderResult] =

        await Promise.all([


          db.from("profiles")

            .select("*")

            .limit(1000),


          db.from("social_posts")

            .select("*")

            .order("created_at", {

              ascending: false

            })

            .limit(200),


          db.rpc("social_is_admin"),


          db.rpc(

            "social_has_permission",

            {

              p_permission: "legal"

            }

          ),


          db.rpc("social_v8_founder_identity")

        ]);


      setPeople(

        Object.fromEntries(

          (check(p) || []).map(

            person => [

              person.id,

              person

            ]

          )

        )

      );


      setPosts(

        check(f) || []

      );


      setAdmin(

        !a.error &&

        a.data === true

      );


      setLegalAdmin(

        !l.error &&

        l.data === true

      );


      setFounder(!founderResult.error && founderResult.data === true);


      setNotice("");


      if (l.error) {

        console.warn(

          "LEGAL yetki kontrolü:",

          l.error.message

        );

      }





    } catch (e) {

      setNotice(e.message);

    } finally {

      setLoading(false);

    }

  }


  useEffect(() => {

    load();

  }, [user.id]);


  // ========================================
  // HIKAYE SURE KONTROLU
  // ========================================

  useEffect(() => {

    if (!story?.expires_at) return;


    const remaining =

      new Date(story.expires_at).getTime() -

      Date.now();


    if (remaining <= 0) {

      setStory(null);

      return;

    }


    const timer = setTimeout(() => {

      setStory(null);

    }, remaining);


    return () => clearTimeout(timer);

  }, [story]);


  const me = people[user.id];


  // ========================================
  // SAYFA GECISLERI
  // ========================================

  function openProfile(id) {

    setProfileId(id);

    setEditing(false);

    setStory(null);

    setPage("profile");

  }


  function openMessages(id = "") {

    setMessageTarget(id);

    setStory(null);

    setPage("messages");

  }


  function openLegal() {

    setStory(null);

    setPage("legal");

  }





  function navigate(id) {

    if (page === "legal" && id !== "legal") {

      setPrivacyVersion(

        old => old + 1

      );

    }


    setStory(null);


    if (id === "profile") {

      openProfile(user.id);

    } else if (id === "messages") {

      openMessages();

    } else {

      setPage(id);

    }

  }


  function renderPost(post) {

    return (

      <Post

        key={post.id}

        post={post}

        user={user}

        person={people[post.user_id]}

        people={people}

        openProfile={openProfile}

        reload={load}

      />

    );

  }


  const stories = posts.filter(

    p =>

      p.kind === "story" &&

      new Date(p.expires_at).getTime() >

        Date.now()

  );


  // ========================================
  // ANA MENU
  // ========================================

  const menus = [

    ["home", "⌂", "Ana Sayfa"],

    ["explore", "⌕", "Keşfet"],

    ["reels", "▶", "Reels"],

    ["create", "＋", "Paylaş"],

    ["messages", "✉", "Mesajlar"],

    ["live", "🔴", "Canlı Yayın"],

    ["wallet", "🪙", "Cüzdan"],
    ["ranking", "🏆", "Sıralamalar"],
    ["agency", "👑", "Ajans"],
    ["agency-apply", "＋", "Ajans başvurusu"],
    ["agency-notifications", "🔔", "Ajans davetleri" + (agencyUnread ? ` (${agencyUnread})` : "")],

    ["profile", "♙", "Profil"],

    ["settings", "⚙", "Ayarlar"],

    ["legal", "🛡", "Yasal Merkez"]

  ];


  if (admin) {

    menus.push(

      ["admin", "◆", "Yönetim"]

    );

  }


  if (legalAdmin) {

    menus.push(

      ["legal-admin", "⚖", "KVKK Yönetimi"]

    );

  }


  if (founder) {
    menus.push(["agency-review", "◆", "Ajans başvuruları"]);
    menus.push(["finance-admin", "◆", "Finans (TEST)"], ["founder-coins", "🪙", "Jeton Ver"]);
  }


  const sharedPostId =

    new URLSearchParams(

      window.location.search

    ).get("post");


  const sharedPost = posts.find(

    post =>

      post.id === sharedPostId &&

      post.kind !== "story"

  );


  // ========================================
  // ANA TASARIM
  // ========================================

  return (

    <div className="app-shell">


      <GlobalGiftBanner db={db} user={user} onOpenLive={id => { setRequestedLive({id, nonce: Date.now()}); navigate("live"); }} />
      {/* V7.0 SISTEMLERI */}

      <V8Integration db={db} user={user} />
      <V7System

        db={db}

        user={user}

        page={page}

      />


      {/* GIZLILIK IZINLERI */}

      {page !== "legal" && (

        <CookieConsent

          key={

            user.id +

            "-" +

            privacyVersion

          }

          db={db}

          user={user}

          onLegal={openLegal}

        />

      )}


      {/* SOL MENU */}

      <aside className="sidebar">


        <div className="brand">

          <img src={logo} alt="" />

          <div>

            <h2>CAN SOCIAL</h2>

            <small>

              V{VERSION}

            </small>

          </div>

        </div>


        {menus.map(([id, icon, label]) => (

          <button

            key={id}

            className={

              page === id

                ? "nav active"

                : "nav"

            }

            onClick={() => navigate(id)}

          >

            <span>{icon}</span>

            <b>{label}</b>

          </button>

        ))}


        <button

          className="nav"

          onClick={async () => {

            try {

              check(

                await db.auth.signOut()

              );

            } catch (e) {

              setNotice(e.message);

            }

          }}

        >

          🚪 Çıkış Yap

        </button>

      </aside>


      {/* ANA ICERIK */}

      <main className="content">


        <header className="topbar">

          <strong>CAN SOCIAL</strong>


          <button

            className="plain"

            onClick={() =>

              openProfile(user.id)

            }

          >

            <Avatar person={me} />

          </button>

        </header>


        {notice && (

          <p className="message">

            {notice}

          </p>

        )}


        {loading && (

          <p className="muted">

            İçerikler yükleniyor...

          </p>

        )}


        {/* =================================
            ANA SAYFA
        ================================= */}

        {page === "home" && (

          <>


            {sharedPost && (

              <section className="card">

                <h3>

                  Paylaşılan Gönderi

                </h3>

                {renderPost(sharedPost)}

              </section>

            )}


            <div className="story-strip">


              <button

                className="story-item plain"

                onClick={() =>

                  setPage("create")

                }

              >

                <div className="story-ring">

                  ＋

                </div>

                <small>Hikâyen</small>

              </button>


              {stories.map(s => (

                <button

                  key={s.id}

                  className="story-item plain"

                  onClick={() => setStory(s)}

                >

                  <div

                    className={

                      s.audience === "close_friends"

                        ? "story-ring cs7-close-friends-ring"

                        : "story-ring"

                    }

                  >

                    <Avatar

                      person={people[s.user_id]}

                      size={58}

                    />

                  </div>


                  <small>

                    {

                      people[s.user_id]?.username ||

                      "kullanici"

                    }

                  </small>


                  <BotBadge

                    db={db}

                    userId={s.user_id}

                  />

                </button>

              ))}

            </div>


            <section className="card"><h3>CAN SOCIAL V8 BETA</h3><p>Yayın kazancını cüzdanından jetona çevirebilirsin. Kurucunun verdiği jetonlarla da canlı yayınlarda hediye gönderebilirsin.</p><button className="ghost" onClick={() => navigate("wallet")}>Cüzdan</button> <button className="ghost" onClick={() => navigate("ranking")}>Sıralamalar</button></section>


            <Composer

              user={user}

              reload={load}

            />


            {posts

              .filter(p =>

                p.kind !== "story" &&

                p.id !== sharedPost?.id

              )

              .map(renderPost)}

          </>

        )}


        {/* =================================
            YENI PAYLASIM
        ================================= */}

        {page === "create" && (

          <Composer

            user={user}

            reload={load}

          />

        )}


        {/* =================================
            KESFET
        ================================= */}

        {page === "explore" && (

          <section className="card">

            <h2>Keşfet</h2>


            <input

              placeholder="Kullanıcı ara..."

              value={search}

              onChange={e =>

                setSearch(e.target.value)

              }

            />


            {Object.values(people)

              .filter(p =>

                (p.username || "")

                  .toLowerCase()

                  .includes(

                    search.toLowerCase()

                  )

              )

              .map(p => (

                <button

                  key={p.id}

                  className="plain user-row"

                  onClick={() =>

                    openProfile(p.id)

                  }

                >

                  <Avatar person={p} />

                  <Name person={p} />

                </button>

              ))}

          </section>

        )}


        {/* =================================
            REELS
        ================================= */}

        {page === "reels" && (

          <>

            <h2>Reels</h2>

            {posts

              .filter(p =>

                p.kind === "reel"

              )

              .map(renderPost)}

          </>

        )}


        {/* =================================
            MESAJLASMA
        ================================= */}

        {page === "messages" && (

          <Messages

            key={

              messageTarget ||

              "messages"

            }

            db={db}

            user={user}

            logo={logo}

            profiles={

              Object.values(people)

            }

            initialTargetId={messageTarget}

          />

        )}


        {/* CAN SOCIAL LIVE V8 */}

        {page === "live" && (

          <Live

            db={db}

            user={user}

            profile={me}

            logo={logo}
            admin={admin}
            onProfile={openProfile}
            requestedLive={requestedLive}

          />

        )}


        {page === "wallet" && <Wallet db={db} user={user} logo={logo} onClose={() => navigate("home")} />}
        {page === "agency-apply" && <AgencyApplications db={db} user={user} />}
        {page === "agency-review" && founder && <AgencyApplications db={db} user={user} admin />}
        {page === "agency" && <AgencyManager db={db} user={user} logo={logo} onClose={() => navigate("home")} />}
        {page === "agency-notifications" && <AgencyNotifications db={db} user={user} logo={logo} onUnreadChange={setAgencyUnread} onClose={() => navigate("home")} />}
        {page === "ranking" && <Ranking db={db} user={user} logo={logo} onClose={() => navigate("home")} />}
        {page === "finance-admin" && (founder ? <FinanceAdmin db={db} user={user} logo={logo} onClose={() => navigate("home")} /> : <p>Yetkisiz erişim.</p>)}
        {page === "founder-coins" && (founder ? <FounderCoinManager db={db} user={user} logo={logo} onClose={() => navigate("home")} /> : <p>Yetkisiz erişim.</p>)}


        {/* =================================
            AYARLAR
        ================================= */}

        {page === "settings" && (

          <>





            <section className="card">

              <h2>

                Gizlilik ve Yasal İşlemler

              </h2>

              <button onClick={openLegal}>

                🛡️ Yasal Bilgilendirme Merkezi

              </button>

              <p>

                KVKK başvuruları,

                hesap silme başvuruları

                ve gizlilik tercihleri.

              </p>

            </section>


            <V7Settings

              db={db}

              user={user}

              logo={logo}

              onProfile={openProfile}

              onUpdated={load}

            />

          </>

        )}


        {/* =================================
            CAN SOCIAL ADMIN
        ================================= */}

        {page === "admin" && admin && (

          <>


            {founder && <section className="card"><h2>Finans yönetimi (TEST)</h2><button onClick={() => navigate("finance-admin")}>Finans paneli</button> <button onClick={() => navigate("founder-coins")}>Jeton Ver</button></section>}


            {legalAdmin && (

              <section className="card">

                <h2>

                  CAN SOCIAL LEGAL ADMIN

                </h2>

                <button

                  onClick={() =>

                    setPage("legal-admin")

                  }

                >

                  ⚖️ KVKK Başvurularını Yönet

                </button>

              </section>

            )}


            <V7Admin

              db={db}

              user={user}

              close={() =>

                setPage("home")

              }

            />

          </>

        )}





        {/* =================================
            LEGAL CENTER
        ================================= */}

        {page === "legal" && (

          <LegalCenter

            db={db}

            user={user}

            onClose={() => {

              setPrivacyVersion(

                old => old + 1

              );

              setPage("home");

            }}

          />

        )}


        {/* =================================
            LEGAL ADMIN
        ================================= */}

        {page === "legal-admin" && (

          legalAdmin ? (

            <>

              <button

                className="ghost"

                onClick={() =>

                  setPage(

                    admin ? "admin" : "home"

                  )

                }

              >

                ← Yönetim Paneline Dön

              </button>


              <LegalAdmin db={db} />

            </>

          ) : (

            <section className="card">

              <h2>Yetkisiz Erişim</h2>

              <p>

                KVKK yönetim yetkiniz

                bulunmuyor.

              </p>

            </section>

          )

        )}


        {/* =================================
            PROFIL
        ================================= */}

        {page === "profile" && (

          <>


            <section className="card">

              {people[profileId] ? (

                <>


                  <ProfileCover

                    key={profileId}

                    db={db}

                    user={user}

                    profile={people[profileId]}

                    logo={logo}

                    onUpdated={load}

                  />


                  <div className="profile-header">


                    <Avatar

                      person={people[profileId]}

                      size={90}

                    />


                    <div>

                      <Name

                        person={people[profileId]}

                      />

                      <OnlineStatus

                        db={db}

                        userId={profileId}

                      />

                    </div>

                  </div>


                  <p>

                    {people[profileId]?.bio}

                  </p>


                  <div className="actions">


                    {profileId === user.id ? (

                      <button

                        onClick={() =>

                          setEditing(!editing)

                        }

                      >

                        Profili Düzenle

                      </button>

                    ) : (

                      <>


                        <FollowButton

                          db={db}

                          user={user}

                          targetId={profileId}

                          onUpdated={load}

                        />


                        <BlockButton

                          db={db}

                          user={user}

                          targetId={profileId}

                          onUpdated={load}

                        />


                        <button

                          className="ghost"

                          onClick={() =>

                            openMessages(profileId)

                          }

                        >

                          Mesaj Gönder

                        </button>

                      </>

                    )}

                  </div>

                </>

              ) : (

                <p>

                  Profil bulunamadı.

                </p>

              )}

            </section>


            {people[profileId] && (
              <Highlights
                key={profileId}
                db={db}
                user={user}
                profile={people[profileId]}
                renderMedia={post => <Media post={post} />}
              />
            )}

            {profileId === user.id &&

              (editing || !me) && (

                <ProfileEditor

                  key={user.id}

                  user={user}

                  profile={me}

                  reload={load}

                />

              )}


            {posts

              .filter(p =>

                p.user_id === profileId &&

                p.kind !== "story"

              )

              .map(renderPost)}

          </>

        )}

      </main>


      {/* ===================================
          SAG MENU
      =================================== */}

      <aside className="rightbar">


        <section className="card">


          <Avatar

            person={me}

            size={65}

          />


          <Name person={me} />


          <p>

            CAN SOCIAL V{VERSION}

          </p>


          <button

            className="ghost"

            onClick={load}

          >

            Yenile

          </button>

        </section>





        {/* YASAL MERKEZ */}

        <section className="card">

          <h3>CAN SOCIAL LEGAL</h3>


          <button

            className="ghost"

            onClick={openLegal}

          >

            Yasal Belgeler

          </button>


          <button

            className="ghost"

            onClick={openLegal}

          >

            KVKK ve Gizlilik

          </button>


          <button

            className="ghost"

            onClick={openLegal}

          >

            Hesap Silme Başvurusu

          </button>

        </section>


        <InstallApp />

        <WhatsApp db={db} />


        <footer>

          CAN SOFTWARE OFFICIAL

          <br />

          Kurucu ve Geliştirici

          <br />

          Ahmet Utku Can

        </footer>

      </aside>


      {/* ===================================
          24 SAATLIK HIKAYE
      =================================== */}

      {story && (

        <div

          className="modal-backdrop"

          onClick={() =>

            setStory(null)

          }

        >

          <section

            className="story-modal"

            onClick={e =>

              e.stopPropagation()

            }

          >


            <button

              className="ghost"

              onClick={() =>

                setStory(null)

              }

            >

              ✕ Kapat

            </button>


            <Name

              person={people[story.user_id]}

            />


            {story.audience === "close_friends" && (

              <p style={{

                color: "#22c55e"

              }}>

                🟢 Yakın Arkadaşlar

              </p>

            )}


            <Media post={story} />
            <AddToHighlight db={db} user={user} story={story} />


            <p>{story.body}</p>

          </section>

        </div>

      )}

    </div>

  );

}


// ==========================================
// OTURUM MFA VE LEGAL GATE
// ==========================================

function App() {

  const [session, setSession] =
    useState(null);

  const [loading, setLoading] =
    useState(true);

  const [recovery, setRecovery] =
    useState(false);

  const [password, setPassword] =
    useState("");

  const [notice, setNotice] =
    useState("");

  const [busy, setBusy] =
    useState(false);


  useEffect(() => {

    let active = true;


    db.auth.getSession().then(

      ({ data, error }) => {

        if (!active) return;


        if (error) {

          setNotice(error.message);

        }


        setSession(

          data?.session || null

        );


        setLoading(false);

      }

    );


    const {

      data: { subscription }

    } = db.auth.onAuthStateChange(

      (event, next) => {

        if (!active) return;


        setSession(next);

        setLoading(false);


        if (event === "PASSWORD_RECOVERY") {

          setRecovery(true);

        }


        if (event === "SIGNED_OUT") {

          setRecovery(false);

        }

      }

    );


    return () => {

      active = false;

      subscription.unsubscribe();

    };

  }, []);


  async function updatePassword(e) {

    e.preventDefault();

    if (busy) return;


    setBusy(true);

    setNotice("");


    try {


      if (

        new TextEncoder()

          .encode(password).length > 72

      ) {

        throw new Error(

          "Parola 72 bayttan uzun olamaz."

        );

      }


      check(

        await db.auth.updateUser({

          password

        })

      );


      setPassword("");

      setRecovery(false);


    } catch (e) {

      setNotice(e.message);

    } finally {

      setBusy(false);

    }

  }


  // ========================================
  // YUKLEME EKRANI
  // ========================================

  if (loading) {

    return (

      <div className="loading-screen">

        <img src={logo} alt="" />

        <h1>CAN SOCIAL</h1>

        <p>

          V{VERSION} yükleniyor...

        </p>

      </div>

    );

  }


  // ========================================
  // SIFRE YENILEME
  // ========================================

  if (recovery && session) {

    return (

      <div className="auth-page">

        <form

          className="auth-card"

          onSubmit={updatePassword}

        >

          <img

            src={logo}

            className="auth-logo"

            alt="CAN SOCIAL"

          />


          <h2>

            Yeni Şifre Belirle

          </h2>


          <input

            type="password"

            autoComplete="new-password"

            required

            minLength={6}

            value={password}

            onChange={e =>

              setPassword(e.target.value)

            }

          />


          <button disabled={busy}>

            {

              busy

                ? "Güncelleniyor..."

                : "Şifreyi Güncelle"

            }

          </button>


          {notice && (

            <p>{notice}</p>

          )}

        </form>

      </div>

    );

  }


  // ========================================
  // GIRIS YAPILMAMIS
  // ========================================

  if (!session) {

    return <Auth />;

  }


  // ========================================
  // GUVENLIK VE YASAL KONTROL
  // ========================================

  return (

    <MFAGate

      db={db}

      logo={logo}

      key={session.user.id}

    >

      <LegalGate

        db={db}

        user={session.user}

        logo={logo}

      >

        <Dashboard

          key={session.user.id}

          session={session}

        />

      </LegalGate>

    </MFAGate>

  );

}


// ==========================================
// CAN SOCIAL UYGULAMASINI BASLAT
// ==========================================

createRoot(

  document.getElementById("root")

).render(

  <App />

);


// CAN SOCIAL V8.0 BETA — CAN SOFTWARE
