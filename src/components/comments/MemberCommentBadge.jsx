export default function MemberCommentBadge({ author, noteOwner }) {
  const badge = author?.statusBadge;
  const name = String(author?.name || author?.displayName || author?.username || "").trim().split(/\s+/)[0];
  const context = noteOwner?.ownerUserId || noteOwner?.id || noteOwner?._id || author?.memberBadgeContextCreatorId;
  const memberships = context ? (author?.memberBadges || []).filter(member => String(member.creatorId) === String(context)) : [];
  if (!memberships.length && (!name || !badge?.emoji)) return null;
  const label = String(badge?.label || name).replace(/^\p{Extended_Pictographic}(?:\uFE0F)?\s*/u, "") || name;
  return <>{memberships.map(member => <span className="comment-world-member-badge" key={member.worldId} title={member.label}><svg aria-hidden="true" width="12" height="12" viewBox="0 0 32 32" fill="none" style={{ marginInlineEnd: 3 }}><circle cx="16" cy="16" r="6.6" stroke="currentColor" strokeWidth="2" /><ellipse cx="16" cy="16" rx="4.8" ry="14" transform="rotate(32 16 16)" stroke="currentColor" strokeWidth="2" /></svg>{member.label}</span>)}{badge?.emoji ? <span aria-label={label} className="comment-member-badge" role="img" title={label}>{badge.emoji}</span> : null}</>;
}
