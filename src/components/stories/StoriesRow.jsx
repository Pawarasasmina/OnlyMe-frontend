import { storyStartIndex } from "../../utils/storyStartIndex";
/* i18n-source-migrated */
import { msg as __msg } from "../../i18n/runtime.js";
import { useLanguage as __useUiLanguage } from "../../hooks/useLanguage.js";
import { useMemo, useState } from "react";
import { FiRefreshCw } from "react-icons/fi";
import { useNavigate } from "react-router-dom";
import { useFanToast } from "../fanWeb/shared/FanToastContext";
import { useAuth } from "../../hooks/useAuth";
import { useWallStories } from "../../hooks/useStories";
import { canCreateStory, getStoryOwnerId, getUserId } from "../../utils/storyPermissions";
import OfficialSeenStoryViewer from "./OfficialSeenStoryViewer";
import OwnSeenPresenceItem from "./OwnSeenPresenceItem";
import OwnStoryItem from "./OwnStoryItem";
import StoryCreator from "./StoryCreator";
import StoryStripSkeleton from "./StoryStripSkeleton";
import StoryViewer from "./StoryViewer";
import WallStoryPersonItem from "./WallStoryPersonItem";

function ownUser(currentUser, user, viewer) {
  return {
    activeStatus: viewer?.activeStatus || user?.activeStatus || null,
    avatar: viewer?.avatar || viewer?.avatarUrl || currentUser?.avatar || user?.avatar || user?.profileImage || "",
    id: viewer?.id || getUserId(user) || "me",
    name: viewer?.name || currentUser?.name || user?.name || user?.displayName || __msg("fanWeb.you"),
    username: viewer?.username || user?.username || "you",
    verified: Boolean(viewer?.verified || user?.verified || user?.isVerified),
  };
}

function StoriesRow({ currentUser }) {
  __useUiLanguage();
  const navigate = useNavigate();
  const { loading: authLoading, user } = useAuth();
  const { showToast } = useFanToast();
  const canCreate = canCreateStory(user);
  const showStoryPublishing = canCreate;
  const viewerId = getUserId(user);
  // The cached profile is only a paint optimization. Wait for the HttpOnly
  // cookie session probe before calling this protected endpoint, otherwise an
  // expired cached session leaves Stories in an error state on Seen and Wall.
  const storiesQuery = useWallStories(
    { fallbackUser: { ...currentUser, ...user }, viewerId },
    { enabled: !authLoading && Boolean(user) },
  );
  const [creatorOpen, setCreatorOpen] = useState(false);
  const [seenStoryOpen, setSeenStoryOpen] = useState(false);
  const [viewer, setViewer] = useState({ groupId: null, index: 0 });
  const [playbackOrder, setPlaybackOrder] = useState([]);

  const wallData = storiesQuery.data || { items: [], viewer: ownUser(currentUser, user) };
  const me = ownUser(currentUser, user, wallData.viewer);
  const ownStories = useMemo(() => (wallData.viewer?.stories || []).map((story) => ({ ...story, isOwn: true, isOwner: true })), [wallData.viewer?.stories]);
  const peopleGroups = useMemo(() => (
    wallData.items || []
  ).filter((group) => String(group.user?.id || "") !== String(me.id || "") && (group.stories || []).length > 0)
    .map((group, position) => ({ group, position }))
    .sort((left, right) => Number(Boolean(right.group.hasUnseenStories)) - Number(Boolean(left.group.hasUnseenStories)) || left.position - right.position)
    .map(({ group }) => group), [me.id, wallData.items]);

  const navigationGroups = viewer.groupId
    ? playbackOrder.map(id => peopleGroups.find(group => String(group.id || group.user?.id) === id)).filter(Boolean)
    : peopleGroups;
  const openViewer = (next) => {
    setPlaybackOrder(peopleGroups.map(group => String(group.id || group.user?.id)));
    setViewer(next);
  };

  const activeGroup = useMemo(() => {
    if (viewer.groupId === "own") return { id: "own", stories: ownStories };
    return peopleGroups.find((group) => group.id === viewer.groupId || group.user?.id === viewer.groupId);
  }, [ownStories, peopleGroups, viewer.groupId]);

  const openCreator = () => {
    if (!canCreate) {
      showToast(__msg("stories.storyPublishingIsNotAvailableForThisAccount"));
      return;
    }
    setCreatorOpen(true);
  };

  const openOwnStory = () => {
    if (!ownStories.length) {
      openCreator();
      return;
    }
    openViewer({ groupId: "own", index: storyStartIndex(ownStories, true) });
  };

  const openStoryAfterSeen = () => {
    setSeenStoryOpen(false);
    if (ownStories.length) {
      openViewer({ groupId: "own", index: storyStartIndex(ownStories, true) });
      return;
    }
    const firstGroup = peopleGroups[0];
    if (!firstGroup) return;
    const firstIndex = firstGroup.stories.findIndex((story) => !story.viewed);
    openViewer({ groupId: firstGroup.id || firstGroup.user.id, index: firstIndex >= 0 ? firstIndex : 0 });
  };

  const openNextStoryGroup = () => {
    const currentIndex = navigationGroups.findIndex((group) => group.id === viewer.groupId || group.user?.id === viewer.groupId);
    const nextGroup = viewer.groupId === "own" ? navigationGroups[0] : navigationGroups[currentIndex + 1];
    if (!nextGroup) {
      setViewer({ groupId: null, index: 0 });
      return;
    }
    const firstUnseenIndex = nextGroup.stories.findIndex((story) => !story.viewed);
    setViewer({
      groupId: nextGroup.id || nextGroup.user.id,
      index: firstUnseenIndex >= 0 ? firstUnseenIndex : 0,
    });
  };

  const openPreviousStoryGroup = () => {
    const currentIndex = navigationGroups.findIndex((group) => group.id === viewer.groupId || group.user?.id === viewer.groupId);
    const previousGroup = currentIndex > 0 ? navigationGroups[currentIndex - 1] : null;
    if (!previousGroup) return;
    setViewer({
      groupId: previousGroup.id || previousGroup.user.id,
      index: Math.max(0, previousGroup.stories.length - 1),
    });
  };

  if (authLoading || (storiesQuery.isLoading && !storiesQuery.data)) {
    return <StoryStripSkeleton />;
  }

  return (
    <>
      <div className="wall-story-strip atseen-hide-scrollbar" aria-label={__msg("stories.homeStoriesAndStatuses")}>
        <OwnSeenPresenceItem activeStatus={me.activeStatus} onOpen={() => setSeenStoryOpen(true)} />
        {showStoryPublishing ? (
          <OwnStoryItem
            activeStatus={me.activeStatus}
            hasStories={ownStories.length > 0}
            hasUnseen={ownStories.some((story) => !story.viewed)}
            onAdd={openCreator}
            onOpen={openOwnStory}
            onStatus={() => navigate("/profile/status")}
            storyCount={ownStories.length}
            user={me}
          />
        ) : null}
        {storiesQuery.isError ? (
          <button className="wall-story-error" onClick={() => storiesQuery.refetch()} type="button">
            <FiRefreshCw aria-hidden="true" />{__msg("activity.retry")}</button>
        ) : null}
        {!storiesQuery.isError && peopleGroups.map((group) => {
          const firstUnseenIndex = group.stories.findIndex((story) => !story.viewed);
          return (
            <WallStoryPersonItem
              group={group}
              key={group.id || group.user.id}
              onOpenStory={() => openViewer({ groupId: group.id || group.user.id, index: firstUnseenIndex >= 0 ? firstUnseenIndex : 0 })}
            />
          );
        })}
      </div>

      <OfficialSeenStoryViewer isOpen={seenStoryOpen} onClose={() => setSeenStoryOpen(false)} onComplete={openStoryAfterSeen} />
      {showStoryPublishing ? (
        <StoryCreator
          isOpen={creatorOpen}
          onClose={() => setCreatorOpen(false)}
          onPublished={(story) => {
            setCreatorOpen(false);
            const ownerId = getStoryOwnerId(story);
            if (ownerId && String(ownerId) !== String(me.id)) return;
            storiesQuery.refetch();
          }}
        />
      ) : null}
      <StoryViewer
        initialIndex={viewer.index}
        isOpen={Boolean(activeGroup?.stories?.length)}
        onAddStory={showStoryPublishing ? openCreator : undefined}
        onClose={() => setViewer({ groupId: null, index: 0 })}
        onComplete={openNextStoryGroup}
        onPreviousComplete={openPreviousStoryGroup}
        stories={activeGroup?.stories || []}
      />
    </>
  );
}

export default StoriesRow;
