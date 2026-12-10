
import React, {
  useEffect,
  useState
} from "react";

import "./V7.css";

const DEFAULT = {
  whatsapp_channel:
    "https://whatsapp.com/channel/0029VbA3imvEQIaujKVgBi03",

  whatsapp_support:
    "https://wa.me/2250153250455",

  support_phone:
    "+225 01 53 25 04 55"
};

function safeWhatsApp(value, fallback) {

  try {

    const url = new URL(value);

    if (
      url.protocol === "https:" &&
      [
        "whatsapp.com",
        "www.whatsapp.com",
        "wa.me"
      ].includes(url.hostname)
    ) {
      return url.href;
    }

  } catch {}

  return fallback;
}

export default function WhatsApp({
  db,
  floating = false
}) {

  const [settings, setSettings] =
    useState(DEFAULT);

  useEffect(() => {

    if (!db) return;

    db.from("social_site_settings")
      .select("key,value")
      .in("key", Object.keys(DEFAULT))
      .then(({ data, error }) => {

        if (!error && data) {

          setSettings({
            ...DEFAULT,

            ...Object.fromEntries(
              data.map(r =>
                [r.key, r.value]
              )
            )
          });

        }

      });

  }, [db]);

  const channel = safeWhatsApp(
    settings.whatsapp_channel,
    DEFAULT.whatsapp_channel
  );

  const support = safeWhatsApp(
    settings.whatsapp_support,
    DEFAULT.whatsapp_support
  );

  if (floating) {

    return (

      <a
        className="cs7-whatsapp-floating"
        href={support}
        target="_blank"
        rel="noopener noreferrer"
      >

        ☎ WhatsApp Destek

      </a>

    );

  }

  return (

    <section className="card cs7-whatsapp">

      <h2>CAN SOCIAL WHATSAPP</h2>

      <p>
        Duyurularımızı takip et veya
        destek ekibimize ulaş.
      </p>

      <a
        href={channel}
        target="_blank"
        rel="noopener noreferrer"
      >

        WhatsApp Kanalına Katıl

      </a>

      <a
        href={support}
        target="_blank"
        rel="noopener noreferrer"
      >

        WhatsApp Destek Hattı

      </a>

      <small>
        {settings.support_phone}
      </small>

    </section>

  );
}
