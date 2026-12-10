import React from "react";
import ProfileCover from "./ProfileCover.jsx";
import Highlights from "./Highlights.jsx";
import BotBadge from "./BotBadge.jsx";
import OnlineStatus from "./OnlineStatus.jsx";
import FollowButton from "./FollowButton.jsx";
import BlockButton from "./BlockButton.jsx";
import "./V7.css";

export function ProfileExtras({
  db,
  user,
  profile,
  logo,
  onStory,
  onUpdated
}) {
  if (!profile?.id || !user?.id) return null;

  return (
    <>
      <ProfileCover
        key={profile.id}
        db={db}
        user={user}
        profile={profile}
        logo={logo}
        onUpdated={onUpdated}
      />

      <div className="actions">
        <BotBadge
          db={db}
          userId={profile.id}
        />

        <OnlineStatus
          db={db}
          userId={profile.id}
        />
      </div>

      <Highlights
        db={db}
        user={user}
        profile={profile}
        logo={logo}
        onStory={onStory}
      />

      {profile.id !== user.id && (
        <div className="actions">
          <FollowButton
            db={db}
            user={user}
            targetId={profile.id}
            onUpdated={onUpdated}
          />

          <BlockButton
            db={db}
            user={user}
            targetId={profile.id}
            onUpdated={onUpdated}
          />
        </div>
      )}
    </>
  );
}
