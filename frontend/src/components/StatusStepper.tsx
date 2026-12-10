import type { OrderStatus } from '../api/client';

const STAGES: Array<{ id: OrderStatus; label: string; subtitle: string }> = [
  { id: 'ordered', label: '1. Naručeno', subtitle: 'ordered' },
  { id: 'paid', label: '2. Plaćeno', subtitle: 'paid' },
  { id: 'created', label: '3. Izrađeno', subtitle: 'created' },
  { id: 'shipped', label: '4. Poslato', subtitle: 'shipped' }
];

export function StatusStepper({ status }: { status: OrderStatus }) {
  if (status === 'canceled') {
    return (
      <div
        className="error-banner"
        role="status"
        data-testid="canceled-banner"
        style={{ margin: '1.25rem 0' }}
      >
        <strong>Porudžbina je otkazana (canceled).</strong> Neplaćena porudžbina je trajno
        zatvorena i neće biti prosleđena na izradu.
      </div>
    );
  }

  const currentIdx = STAGES.findIndex((s) => s.id === status);

  return (
    <div className="stepper" aria-label="Status porudžbine">
      {STAGES.map((stage, idx) => {
        const cls =
          idx < currentIdx ? 'step-item completed' : idx === currentIdx ? 'step-item active' : 'step-item';
        return (
          <div key={stage.id} className={cls}>
            <div style={{ fontWeight: 700, color: 'var(--gold-light)' }}>{stage.label}</div>
            <div className="text-muted" style={{ fontSize: '0.8rem' }}>
              {stage.subtitle}
            </div>
          </div>
        );
      })}
    </div>
  );
}
