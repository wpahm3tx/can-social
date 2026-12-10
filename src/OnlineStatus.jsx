
import React, {
  useEffect,
  useState
} from "react";

import "./V7.css";

export function PresenceTracker({ db, user }) {

  useEffect(() => {

    if (!user?.id) return;

    async function heartbeat() {

      if (
        document.visibilityState !== "visible"
      ) return;

      const result = await db
        .from("social_presence")
        .upsert({
          user_id: user.id,
          last_seen: new Date().toISOString(),
          online: true
        });

      if (result.error) {
        console.error(result.error.message);
      }
    }

    heartbeat();

    const timer = setInterval(
      heartbeat,
      30000
    );

    document.addEventListener(
      "visibilitychange",
      heartbeat
    );

    return () => {

      clearInterval(timer);

      document.removeEventListener(
        "visibilitychange",
        heartbeat
      );

    };

  }, [db, user?.id]);

  return null;
}

export default function OnlineStatus({
  db,
  userId
}) {

  const [online, setOnline] = useState(false);

  useEffect(() => {

    let active = true;

    async function load() {

      const result = await db.rpc(
        "social_online_status",
        {
          p_user: userId
        }
      );

      if (active) {
        setOnline(
          !result.error &&
          result.data === true
        );
      }

    }

    if (!userId) return;

    load();

    const timer = setInterval(load, 30000);

    return () => {
      active = false;
      clearInterval(timer);
    };

  }, [db, userId]);

  if (!online) return null;

  return (
    <span>
      <span className="cs7-online-dot" />
      Çevrimiçi
    </span>
  );
}
