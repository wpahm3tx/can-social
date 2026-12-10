
import React, {
  useEffect,
  useState,
  useRef
} from "react";

import "./V7.css";

export function useTyping({
  db,
  userId,
  receiverId
}) {

  const lastSent = useRef(0);

  async function typing() {

    if (!userId || !receiverId) return;

    if (Date.now() - lastSent.current < 2000) {
      return;
    }

    lastSent.current = Date.now();

    await db.from("social_typing")
      .upsert({
        sender_id: userId,
        receiver_id: receiverId,
        updated_at:
          new Date().toISOString(),
        expires_at:
          new Date(Date.now() + 8000)
            .toISOString()
      });
  }

  async function stopTyping() {

    if (!userId || !receiverId) return;

    await db.from("social_typing")
      .delete()
      .eq("sender_id", userId)
      .eq("receiver_id", receiverId);
  }

  return {
    typing,
    stopTyping
  };
}

export default function TypingStatus({
  db,
  userId,
  receiverId
}) {

  const [typing, setTyping] = useState(false);

  useEffect(() => {

    let active = true;

    async function load() {

      if (!userId || !receiverId) return;

      const result = await db
        .from("social_typing")
        .select("sender_id")
        .eq("sender_id", receiverId)
        .eq("receiver_id", userId)
        .gt(
          "expires_at",
          new Date().toISOString()
        )
        .maybeSingle();

      if (active) {
        setTyping(
          !result.error &&
          Boolean(result.data)
        );
      }

    }

    load();

    const timer = setInterval(load, 2500);

    return () => {
      active = false;
      clearInterval(timer);
    };

  }, [db, userId, receiverId]);

  if (!typing) return null;

  return (

    <div className="cs7-typing">

      <span>Yazıyor</span>

      <span className="cs7-typing-dot" />
      <span className="cs7-typing-dot" />
      <span className="cs7-typing-dot" />

    </div>

  );
}
