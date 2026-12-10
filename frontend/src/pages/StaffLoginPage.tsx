import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiClient, ApiClientError } from '../api/client';
import { ErrorBanner } from '../components/ErrorBanner';

export function StaffLoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await apiClient.staffLogin(email, password);
      navigate('/radionica/porudzbine');
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Prijava nije uspela.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="card" style={{ maxWidth: '460px', margin: '1rem auto' }}>
      <span className="badge" style={{ marginBottom: '0.75rem' }}>
        RADIONICA • PRIJAVA OSOBLJA
      </span>
      <h1 className="heading-display" style={{ fontSize: '1.6rem' }}>
        Prijava za radionicu
      </h1>
      <p className="text-muted" style={{ marginTop: 0 }}>
        Pristup pregledu porudžbina i ažuriranju statusa izrade.
      </p>

      <ErrorBanner message={error} />

      <form onSubmit={handleSubmit} noValidate>
        <div className="form-group">
          <label className="form-label" htmlFor="staff-email">
            Email
          </label>
          <input
            id="staff-email"
            className="input"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <div className="form-group">
          <label className="form-label" htmlFor="staff-password">
            Lozinka
          </label>
          <div className="password-input-row">
            <input
              id="staff-password"
              className="input"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button
              type="button"
              className="btn btn-secondary password-toggle-btn"
              aria-pressed={showPassword}
              aria-label={showPassword ? 'Sakrij šifru' : 'Prikaži šifru'}
              onClick={() => setShowPassword((prev) => !prev)}
            >
              {showPassword ? 'Sakrij šifru' : 'Prikaži šifru'}
            </button>
          </div>
        </div>
        <button type="submit" className="btn btn-primary" disabled={loading} style={{ width: '100%' }}>
          {loading ? 'Prijavljivanje...' : 'Prijavi se'}
        </button>
      </form>
    </section>
  );
}
