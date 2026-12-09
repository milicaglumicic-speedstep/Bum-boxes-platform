import type { ApiErrorDetail } from '../api/client';

interface ErrorBannerProps {
  message: string | null;
  details?: ApiErrorDetail[];
}

export function ErrorBanner({ message, details }: ErrorBannerProps) {
  if (!message) return null;

  return (
    <div className="error-banner" role="alert">
      <strong>{message}</strong>
      {details && details.length > 0 && (
        <ul>
          {details.map((item, idx) => (
            <li key={`${item.field}-${idx}`}>{item.message}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
