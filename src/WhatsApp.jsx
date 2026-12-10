
import React from "react";
import "./V7.css";

const CHANNEL =
  "https://whatsapp.com/channel/0029VbA3imvEQIaujKVgBi03";

const SUPPORT =
  "https://wa.me/2250153250455";

export default function WhatsApp({
  floating = false
}) {
  if (floating) {
    return (
      <a
        className="cs7-whatsapp-floating"
        href={SUPPORT}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="WhatsApp destek hattı"
      >
        ☎ WhatsApp
      </a>
    );
  }

  return (
    <section className="card cs7-whatsapp">
      <h2>CAN SOCIAL İLETİŞİM</h2>

      <p>
        Resmî duyurularımızı takip edin
        veya destek ekibimize ulaşın.
      </p>

      <a
        href={CHANNEL}
        target="_blank"
        rel="noopener noreferrer"
      >
        WhatsApp Kanalına Katıl
      </a>

      <a
        href={SUPPORT}
        target="_blank"
        rel="noopener noreferrer"
      >
        WhatsApp Destek Hattı
      </a>

      <small>+225 01 53 25 04 55</small>
    </section>
  );
}
