import { useEffect } from "react";
import { applyTheme } from "./ThemeSettings.jsx";

export default function ThemeLoader({ db, user }) {

  useEffect(() => {

    let active = true;

    const defaults = {
      theme: "red",
      background: "default",
      animated: false,
      neon: true,
      chat_background: "default"
    };

    applyTheme(defaults);

    if (!user?.id) return;

    async function load() {

      const { data, error } = await db
        .from("social_preferences")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle();

      if (active && !error && data) {
        applyTheme({
          ...defaults,
          ...data
        });
      }

    }

    load();

    return () => {
      active = false;
      applyTheme(defaults);
    };

  }, [db, user?.id]);

  return null;
}
