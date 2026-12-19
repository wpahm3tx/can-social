
import React, {
  useEffect,
  useState
} from "react";

import Admin from "./Admin.jsx";
import {ModerationPanel} from "./V9Management.jsx";
import Analytics from "./Analytics.jsx";
import BotManager from "./BotManager.jsx";
import Support from "./Support.jsx";

import "./V7.css";

export default function V7Admin({
  db,
  user,
  close
}) {

  const [tab, setTab] = useState("classic");

  const [permissions, setPermissions] =
    useState({});

  useEffect(() => {

    let active = true;

    async function load() {

      const keys = [
        "analytics",
        "bots",
        "support",
        "site_settings"
      ];

      const results = await Promise.all(
        keys.map(key =>
          db.rpc("social_has_permission", {
            p_permission: key
          })
        )
      );

      if (!active) return;

      setPermissions(
        Object.fromEntries(
          keys.map((key, i) => [
            key,
            !results[i].error &&
            results[i].data === true
          ])
        )
      );

    }

    load();

    return () => {
      active = false;
    };

  }, [db, user.id]);

  const tabs = [

    ["classic", "Kullanıcı Yönetimi", true],
    ["moderation","İçerik Denetimi",true],

    ["analytics", "Analytics",
      permissions.analytics],

    ["bots", "OTO HESAP Yönetimi",
      permissions.bots],

    ["support", "Destek Merkezi",
      permissions.support],

    ["site_settings", "Site Ayarları",
      permissions.site_settings]

  ];

  return (

    <section className="cs7-settings">

      <h1>CAN SOCIAL MANAGEMENT V7.0</h1>

      <div className="actions">

        {tabs
          .filter(item => item[2])
          .map(([id, label]) => (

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

      {tab==="moderation"&&<ModerationPanel db={db}/>}
      {tab === "classic" && (

        <Admin db={db} close={close} />

      )}

      {tab === "analytics" &&
        permissions.analytics && (

          <Analytics db={db} />

      )}

      {tab === "bots" &&
        permissions.bots && (

          <BotManager db={db} />

      )}

      {tab === "support" &&
        permissions.support && (

          <Support
            db={db}
            user={user}
            admin
          />

      )}

      {tab === "site_settings" &&
        permissions.site_settings && (

          <SiteSettings db={db} />

      )}

    </section>

  );
}

function SiteSettings({ db }) {

  const [settings, setSettings] = useState({});

  const [notice, setNotice] = useState("");

  const fields = [
    ["whatsapp_channel", "WhatsApp Kanalı"],
    ["whatsapp_support", "WhatsApp Destek"],
    ["support_phone", "Destek Numarası"]
  ];

  useEffect(() => {

    db.from("social_site_settings")
      .select("key,value")
      .then(({ data, error }) => {

        if (error) {

          setNotice(error.message);
          return;

        }

        setSettings(
          Object.fromEntries(
            (data || []).map(row =>
              [row.key, row.value]
            )
          )
        );

      });

  }, [db]);

  async function save() {

    const result = await db.rpc(
      "social_update_site_settings",
      {
        p_settings: Object.fromEntries(
          fields.map(([key]) => [
            key,
            settings[key] || ""
          ])
        )
      }
    );

    setNotice(
      result.error
        ? result.error.message
        : "Site ayarları kaydedildi."
    );

  }

  return (

    <section className="card cs7-settings">

      <h2>Site Ayarları</h2>

      {fields.map(([key, label]) => (

        <label key={key}>

          {label}

          <input
            value={settings[key] || ""}
            onChange={e =>
              setSettings(old => ({
                ...old,
                [key]: e.target.value
              }))
            }
          />

        </label>

      ))}

      <button onClick={save}>

        Kaydet

      </button>

      {notice && <p>{notice}</p>}

    </section>

  );
}
