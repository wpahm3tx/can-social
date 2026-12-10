import React, { useEffect, useState } from "react";
import "./V7.css";

export default function BotBadge({ db, userId }) {
  const [isBot, setIsBot] = useState(false);

  useEffect(() => {
    let active = true;
    setIsBot(false);

    if (!userId) return;

    db.rpc("social_is_bot", {
      p_user: userId
    }).then(({ data, error }) => {
      if (active && !error) {
        setIsBot(data === true);
      }
    });

    return () => {
      active = false;
    };
  }, [db, userId]);

  if (!isBot) return null;

  return (
    <span className="cs7-bot-badge">
      OTO HESAP
    </span>
  );
}
