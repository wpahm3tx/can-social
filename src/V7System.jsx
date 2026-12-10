
import React from "react";

import ThemeLoader from "./ThemeLoader.jsx";
import SiteTracker from "./SiteTracker.jsx";

import {
  PresenceTracker
} from "./OnlineStatus.jsx";

import WhatsApp from "./WhatsApp.jsx";

import "./V7.css";

export default function V7System({
  db,
  user,
  page
}) {

  return (

    <>

      <ThemeLoader
        db={db}
        user={user}
      />

      {user?.id && (

        <>

          <SiteTracker
            db={db}
            user={user}
            page={page}
          />

          <PresenceTracker
            db={db}
            user={user}
          />

        </>

      )}

      <WhatsApp
        db={db}
        floating
      />

    </>

  );
}
