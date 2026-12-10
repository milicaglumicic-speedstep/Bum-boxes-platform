import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  apiClient,
  ApiClientError,
  type OrderStatus,
  type StaffOrder,
  type StaffUser
} from '../api/client';
import { ErrorBanner } from '../components/ErrorBanner';
import { formatRsd } from '../components/PriceSummaryCard';

const NEXT_ACTION: Partial<Record<OrderStatus, { next: OrderStatus; label: string }>> = {
  paid: { next: 'created', label: 'Označi kao izrađeno (created)' },
  created: { next: 'shipped', label: 'Označi kao poslato (shipped)' }
};

export function StaffOrdersPage() {
  const navigate = useNavigate();
  const [user, setUser] = useState<StaffUser | null>(null);
  const [orders, setOrders] = useState<StaffOrder[]>([]);
  const [statusFilter, setStatusFilter] = useState<OrderStatus | ''>('');
  const [loading, setLoading] = useState(true);
  const [confirmingCancelId, setConfirmingCancelId] = useState<number | null>(null);
  const [updatingOrderId, setUpdatingOrderId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadOrders = useCallback(
    async (filter: OrderStatus | '') => {
      try {
        const res = await apiClient.listStaffOrders(filter || undefined);
        setOrders(res.orders);
      } catch (err) {
        if (err instanceof ApiClientError && err.status === 401) {
          navigate('/radionica/prijava');
          return;
        }
        setError(err instanceof ApiClientError ? err.message : 'Greška pri učitavanju porudžbina.');
      }
    },
    [navigate]
  );

  useEffect(() => {
    setLoading(true);
    apiClient
      .staffMe()
      .then((res) => {
        setUser(res.user);
        return loadOrders(statusFilter);
      })
      .catch(() => {
        navigate('/radionica/prijava');
      })
      .finally(() => setLoading(false));
  }, [loadOrders, navigate, statusFilter]);

  const handleAdvanceStatus = async (orderId: number, nextStatus: OrderStatus) => {
    setError(null);
    setUpdatingOrderId(orderId);
    try {
      const updated = await apiClient.updateStaffOrderStatus(orderId, nextStatus);
      setConfirmingCancelId(null);
      setOrders((prev) =>
        statusFilter && updated.status !== statusFilter
          ? prev.filter((o) => o.id !== updated.id)
          : prev.map((o) => (o.id === updated.id ? updated : o))
      );
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) {
        navigate('/radionica/prijava');
        return;
      }
      setError(err instanceof ApiClientError ? err.message : 'Nije moguće ažurirati status.');
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const handleLogout = async () => {
    await apiClient.staffLogout();
    navigate('/radionica/prijava');
  };

  if (loading) {
    return (
      <section className="card">
        <p className="text-muted">Učitavanje radioničkog panela...</p>
      </section>
    );
  }

  return (
    <div>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '1rem',
          marginBottom: '1.25rem'
        }}
      >
        <div>
          <h1 className="heading-display" style={{ fontSize: '1.75rem', marginBottom: '0.2rem' }}>
            Radionica — Porudžbine
          </h1>
          {user && (
            <p className="text-muted" style={{ margin: 0 }}>
              Prijavljen: <strong>{user.displayName}</strong> ({user.email})
            </p>
          )}
        </div>
        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
          <select
            aria-label="Filter statusa"
            className="select"
            style={{ width: 'auto' }}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as OrderStatus | '')}
          >
            <option value="">Svi statusi</option>
            <option value="ordered">ordered</option>
            <option value="paid">paid</option>
            <option value="created">created</option>
            <option value="shipped">shipped</option>
            <option value="canceled">canceled</option>
          </select>
          <button type="button" className="btn btn-secondary" onClick={handleLogout}>
            Odjavi se
          </button>
        </div>
      </div>

      <ErrorBanner message={error} />

      <section className="card table-wrap">
        {orders.length === 0 ? (
          <p className="text-muted">Trenutno nema porudžbina za izabrani filter.</p>
        ) : (
          <table className="orders-table">
            <thead>
              <tr>
                <th>Kod</th>
                <th>Kupac i dostava</th>
                <th>Konfiguracija kutije</th>
                <th>Iznos</th>
                <th>Status</th>
                <th>Akcija</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => {
                const action = NEXT_ACTION[order.status];
                return (
                  <tr key={order.id}>
                    <td>
                      <strong>{order.trackingCode}</strong>
                      <div className="text-muted" style={{ fontSize: '0.78rem' }}>
                        {new Date(order.createdAt).toLocaleString('sr-RS')}
                      </div>
                    </td>
                    <td>
                      <div>
                        <strong>{order.customer.name}</strong>
                      </div>
                      <div className="text-muted">{order.customer.phone}</div>
                      <div className="text-muted">
                        {order.customer.address}, {order.customer.postalCode} {order.customer.city}
                      </div>
                    </td>
                    <td>
                      <div>
                        {order.boxConfig.sizePreset} • {order.boxConfig.primaryColor}
                        {order.boxConfig.colorMode === 'two_tone' && order.boxConfig.secondaryColor
                          ? ` + ${order.boxConfig.secondaryColor}`
                          : ''}
                      </div>
                      <div className="text-muted">
                        {order.boxConfig.mechanism} • kol: {order.quantity}
                      </div>
                      {order.note && <div className="text-muted">Napomena: {order.note}</div>}
                    </td>
                    <td>
                      <strong>{formatRsd(order.totalPriceRsd)}</strong>
                    </td>
                    <td>
                      <span className="badge">{order.status}</span>
                    </td>
                    <td>
                      {action ? (
                        <button
                          type="button"
                          className="btn btn-primary"
                          style={{ padding: '0.45rem 0.85rem', fontSize: '0.82rem' }}
                          disabled={updatingOrderId === order.id}
                          onClick={() => handleAdvanceStatus(order.id, action.next)}
                        >
                          {action.label}
                        </button>
                      ) : order.status === 'ordered' ? (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                          <span className="text-muted">Čeka plaćanje</span>
                          {confirmingCancelId === order.id ? (
                            <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                              <button
                                type="button"
                                className="btn btn-danger"
                                style={{ padding: '0.35rem 0.7rem', fontSize: '0.8rem' }}
                                disabled={updatingOrderId === order.id}
                                onClick={() => handleAdvanceStatus(order.id, 'canceled')}
                              >
                                Potvrdi otkazivanje
                              </button>
                              <button
                                type="button"
                                className="btn btn-secondary"
                                style={{ padding: '0.35rem 0.7rem', fontSize: '0.8rem' }}
                                disabled={updatingOrderId === order.id}
                                onClick={() => setConfirmingCancelId(null)}
                              >
                                Odustani
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              className="btn btn-danger"
                              style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem', alignSelf: 'flex-start' }}
                              onClick={() => setConfirmingCancelId(order.id)}
                            >
                              Otkaži porudžbinu
                            </button>
                          )}
                        </div>
                      ) : (
                        <span className="text-muted">
                          {order.status === 'canceled' ? 'Otkazano' : 'Završeno'}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
