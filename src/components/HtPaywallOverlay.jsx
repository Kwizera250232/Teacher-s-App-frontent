import PremiumPlanCards from './PremiumPlanCards';
import './SubscriptionCard.css';

/**
 * Full-screen UCLASS Premium paywall — covers the whole dashboard until the
 * school's plan is active. `closable` renders a ✕ (used for the softer
 * locked-tab overlay); the login paywall is not closable.
 */
export default function HtPaywallOverlay({ subscription, token, onActivated, closable = false, onClose }) {
  return (
    <div className="sub-paywall-overlay" role="dialog" aria-modal="true" aria-label="UCLASS Premium subscription">
      <div className="sub-paywall-panel sub-paywall-panel--wide">
        {closable && (
          <button type="button" className="sub-paywall-close" aria-label="Close" onClick={onClose}>×</button>
        )}
        <div className="sub-paywall-head">
          <div className="sub-card-badge">UCLASS SCHOOL PREMIUM</div>
          <h3 className="sub-paywall-title">One plan. Every feature. One yearly price.</h3>
          <p className="sub-paywall-sub">
            Premium gives your school report cards for every term, the live attendance cockpit,
            staff analytics and the School Showcase — teachers, parents and students always use it free.
          </p>
        </div>
        <PremiumPlanCards subscription={subscription} token={token} onActivated={onActivated} />
      </div>
    </div>
  );
}
