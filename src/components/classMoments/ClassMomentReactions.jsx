import { useState } from 'react';
import { api } from '../../api';
import {
  applyReactionToggle,
  canReactToMoment,
  momentIdNum,
  normalizeReactionEmoji,
} from '../../utils/momentReactions';
import ClassMomentShareButton from './ClassMomentShareButton';
import ClassMomentComments from './ClassMomentComments';

const QUICK_EMOJI = ['❤️', '👍', '😂', '😮', '😢', '🙏', '👏', '🔥'];

export default function ClassMomentReactions({
  moment,
  token,
  onReactionsChange,
  disabled = false,
  hideTally = false,
  hideCounts = false,
  commentsOpen: controlledOpen,
  onCommentsToggle,
  onCommentCount,
}) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const [innerOpen, setInnerOpen] = useState(false);
  const commentsOpen = controlledOpen !== undefined ? controlledOpen : innerOpen;
  const setCommentsOpen = (v) => {
    const next = typeof v === 'function' ? v(commentsOpen) : v;
    if (onCommentsToggle) onCommentsToggle(next);
    else setInnerOpen(next);
  };
  const [commentCount, setCommentCount] = useState(moment.comment_count || 0);
  const [busy, setBusy] = useState(false);
  const reactions = moment.reactions || { counts: {}, mine: null, people: [], total: 0 };
  const counts = reactions.counts || {};
  const mine = reactions.mine;
  const total = reactions.total ?? Object.values(counts).reduce((a, b) => a + b, 0);
  const momentId = momentIdNum(moment.id);

  const react = async (emoji) => {
    if (disabled || busy || !token || !momentId) return;

    const normalized = emoji == null ? '❤️' : normalizeReactionEmoji(emoji);
    const willRemove = mine === normalized;
    const previous = moment.reactions || { counts: {}, mine: null, people: [], total: 0 };
    const optimistic = applyReactionToggle(moment, emoji, willRemove, normalized);

    setPickerOpen(false);
    setBusy(true);
    onReactionsChange?.(momentId, optimistic);

    try {
      const data = await api.post(
        `/class-moments/${momentId}/react`,
        { emoji: willRemove ? normalized : emoji ?? 'like' },
        token
      );
      if (data.reactions) {
        onReactionsChange?.(momentId, data.reactions);
      }
    } catch (err) {
      onReactionsChange?.(momentId, previous);
      const msg = String(err.message || '');
      if (/404|not found/i.test(msg)) {
        alert(
          'Reactions need a server update. Ask your school to deploy the latest API, then try again.'
        );
      } else {
        alert(msg || 'Could not save reaction. Check your connection and try again.');
      }
    } finally {
      setBusy(false);
    }
  };

  if (!canReactToMoment(moment)) return null;

  const summaryEmojis = Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([e]) => e);

  return (
    <div className="cm-soc-reactions">
      {!hideTally && (total > 0 || commentCount > 0) && (
        <div className="cm-soc-reaction-tally" aria-label={`${total} reactions`}>
          {total > 0 && (
            <>
              <span className="cm-soc-reaction-tally__icons">{summaryEmojis.join('')}</span>
              <span className="cm-soc-reaction-tally__count">{total}</span>
            </>
          )}
          {commentCount > 0 && (
            <span
              className="cm-soc-reaction-tally__comments"
              role="button"
              tabIndex={0}
              onClick={() => setCommentsOpen((o) => !o)}
              onKeyDown={(e) => e.key === 'Enter' && setCommentsOpen((o) => !o)}
            >
              {commentCount} comment{commentCount === 1 ? '' : 's'}
            </span>
          )}
        </div>
      )}

      <div className="cm-soc-action-bar">
        <button
          type="button"
          className={`cm-soc-action cm-pill${mine ? ' cm-soc-action--active' : ''}`}
          disabled={disabled || busy}
          aria-label={mine ? 'Remove reaction' : 'React'}
          onClick={() => react(mine === '❤️' ? '❤️' : 'like')}
        >
          <span className="cm-soc-action__icon" aria-hidden>
            {mine || '👋'}
          </span>
          {!hideCounts && total > 0 ? total : ''}
        </button>
        <button
          type="button"
          className={`cm-soc-action cm-pill cm-pill--icon${pickerOpen ? ' cm-soc-action--active' : ''}`}
          disabled={disabled || busy}
          aria-expanded={pickerOpen}
          aria-label="Pick a reaction"
          onClick={() => setPickerOpen((o) => !o)}
        >
          <span className="cm-soc-action__icon" aria-hidden>😊</span>
        </button>
        <button
          type="button"
          className={`cm-soc-action cm-pill${commentsOpen ? ' cm-soc-action--active' : ''}`}
          aria-expanded={commentsOpen}
          aria-label="Comments"
          onClick={() => setCommentsOpen((o) => !o)}
        >
          <span className="cm-soc-action__icon" aria-hidden>💬</span>
          {!hideCounts && commentCount > 0 ? commentCount : ''}
        </button>
        <ClassMomentShareButton moment={moment} token={token} pill />
      </div>

      {commentsOpen && (
        <ClassMomentComments
          moment={moment}
          token={token}
          onCountChange={(id, n) => { setCommentCount(n); onCommentCount?.(n); }}
        />
      )}

      {pickerOpen && (
        <div className="cm-soc-emoji-tray" role="toolbar" aria-label="Choose reaction">
          {QUICK_EMOJI.map((e) => (
            <button
              key={e}
              type="button"
              className={mine === e ? 'active' : ''}
              disabled={busy}
              aria-label={`React with ${e}`}
              onClick={() => react(e)}
            >
              {e}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
