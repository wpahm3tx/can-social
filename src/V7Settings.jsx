
import React, {
  useState
} from "react";

import ThemeSettings from "./ThemeSettings.jsx";
import PrivacySettings from "./PrivacySettings.jsx";
import FollowRequests from "./FollowRequests.jsx";
import CloseFriends from "./CloseFriends.jsx";
import Security from "./Security.jsx";
import Support from "./Support.jsx";
import WhatsApp from "./WhatsApp.jsx";
import InstallApp from "./InstallApp.jsx";

import "./V7.css";

export default function V7Settings({
  db,
  user,
  logo,
  onProfile,
  onUpdated
}) {

  const [tab, setTab] = useState("theme");

  const menus = [
    ["theme", "🎨 Temalar"],
    ["privacy", "🔒 Gizlilik"],
    ["requests", "👥 Takip İstekleri"],
    ["friends", "🟢 Yakın Arkadaşlar"],
    ["security", "🛡 Güvenlik"],
    ["bots", "OTO HESAP Tercihleri"],
    ["support", "☎ Destek"],
    ["app", "📱 Uygulamayı Yükle"]
  ];

  return (

    <section className="cs7-settings">

      <h1>CAN SOCIAL AYARLAR</h1>

      <div className="actions">

        {menus.map(([id, label]) => (

          <button
            key={id}
            className={
              tab === id ? "" : "ghost"
            }
            onClick={() => setTab(id)}
          >

            {label}

          </button>

        ))}

      </div>

      {tab === "theme" && (

        <ThemeSettings db={db} user={user} />

      )}

      {tab === "privacy" && (

        <PrivacySettings
          db={db}
          user={user}
          logo={logo}
        />

      )}

      {tab === "requests" && (

        <FollowRequests
          db={db}
          user={user}
          logo={logo}
          onProfile={onProfile}
          onUpdated={onUpdated}
        />

      )}

      {tab === "friends" && (

        <CloseFriends
          db={db}
          user={user}
          logo={logo}
        />

      )}

      {tab === "security" && (

        <Security db={db} />

      )}

      {tab === "bots" && (

        <BotConsent db={db} user={user} />

      )}

      {tab === "support" && (

        <Support db={db} user={user} />

      )}

      {tab === "app" && (

        <>

          <InstallApp />

          <WhatsApp db={db} />

        </>

      )}

    </section>

  );
}

function BotConsent({ db, user }) {

  const [likes, setLikes] = useState(false);
  const [comments, setComments] =
    useState(false);

  const [notice, setNotice] = useState("");

  React.useEffect(() => {

    db.from("social_bot_interaction_consent")
      .select("*")
      .eq("user_id", user.id)
      .maybeSingle()
      .then(({ data, error }) => {

        if (error) {
          setNotice(error.message);
          return;
        }

        setLikes(Boolean(data?.allow_likes));

        setComments(
          Boolean(data?.allow_comments)
        );

      });

  }, [db, user.id]);

  async function save() {

    const result = await db
      .from("social_bot_interaction_consent")
      .upsert({
        user_id: user.id,
        allow_likes: likes,
        allow_comments: comments
      });

    setNotice(
      result.error
        ? result.error.message
        : "Tercihler kaydedildi."
    );

  }

  return (

    <section className="card cs7-settings">

      <h2>OTO HESAP Etkileşimleri</h2>

      <label className="cs7-switch">

        Otomatik hesapların beğenilerine izin ver

        <input
          type="checkbox"
          checked={likes}
          onChange={e =>
            setLikes(e.target.checked)
          }
        />

      </label>

      <label className="cs7-switch">

        Otomatik hesapların yorumlarına izin ver

        <input
          type="checkbox"
          checked={comments}
          onChange={e =>
            setComments(e.target.checked)
          }
        />

      </label>

      <button onClick={save}>

        Kaydet

      </button>

      {notice && <p>{notice}</p>}

    </section>

  );
}
