
import React, {
  useState,
  useEffect
} from "react";

import "./Professional.css";

export default function ProfessionalBadge({
  db,
  userId
}) {

  const [data, setData] =
    useState(null);

  useEffect(() => {

    let active = true;

    setData(null);

    if (!userId) return;

    async function load() {

      const result = await db.rpc(

        "social_public_professional",

        {
          p_user: userId
        }

      );

      if (active && !result.error) {

        setData(
          result.data?.[0] || null
        );

      }

    }

    load();

    return () => {
      active = false;
    };

  }, [db, userId]);

  if (!data) return null;

  return (

    <div className="cs-professional-badge">

      <span className={

        "cs-pro-badge " +

        data.account_type

      }>

        {data.account_type === "business"

          ? "▥ İŞLETME HESABI"

          : "▶ İÇERİK ÜRETİCİSİ"}

      </span>

      {data.category && (

        <small>{data.category}</small>

      )}

      {data.business_name && (

        <strong>

          {data.business_name}

        </strong>

      )}

      {data.contact_email && (

        <a href={

          "mailto:" +

          data.contact_email

        }>

          E-posta Gönder

        </a>

      )}

      {data.contact_phone && (

        <a href={

          "tel:" +

          data.contact_phone.replace(
            /[^0-9+]/g,
            ""
          )

        }>

          İletişime Geç

        </a>

      )}

    </div>

  );

}
