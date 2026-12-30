import { useState } from 'react';
import { teacherAvatarUrl, avatarColor, avatarInitials } from '../../utils/momentImages';

/**
 * Facebook-style avatar: colored initials circle, real photo on top when it
 * exists AND loads. If the photo 404s it hides itself — never a broken icon.
 */
export default function MomentAvatar({ name, avatarPath, size = 40, className = '' }) {
  const [err, setErr] = useState(false);
  const hasPhoto = avatarPath && !err;
  return (
    <span
      className={`cm-avatar ${className}`}
      style={{ width: size, height: size, background: avatarColor(name), fontSize: size * 0.38 }}
      aria-hidden
    >
      {avatarInitials(name)}
      {hasPhoto && (
        <img
          src={teacherAvatarUrl(avatarPath)}
          alt=""
          loading="lazy"
          onError={() => setErr(true)}
        />
      )}
    </span>
  );
}
