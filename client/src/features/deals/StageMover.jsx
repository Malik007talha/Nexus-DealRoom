import { MANUAL_STAGES } from '../../constants/index.js';
import { Select } from '../../components/ui/Select.jsx';

/** Native select: reliable on touch screens and keyboards. Won deals are locked, so they get none. */
export function StageMover({ deal, onMove, disabled, className = '' }) {
  if (deal.stage === 'Won') return null;
  return (
    <Select
      label={`Move ${deal.title} to another stage`}
      hideLabel
      value=""
      disabled={disabled}
      className={className}
      onChange={(e) => e.target.value && onMove(deal, e.target.value)}
    >
      <option value="">Move to…</option>
      {MANUAL_STAGES.filter((s) => s !== deal.stage).map((s) => (
        <option key={s} value={s}>{s}</option>
      ))}
    </Select>
  );
}
