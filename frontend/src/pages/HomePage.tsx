import { Link } from 'react-router-dom';

const OCCASIONS = [
  {
    icon: '🎉',
    title: 'Gender Reveal',
    description: 'Plave ili roze iskačuće kocke i kiša konfeta za otkrivanje pola bebe.'
  },
  {
    icon: '🎂',
    title: 'Rođendani & Punoletstva',
    description: 'Slatkiši, novac, fotografije ili personalizovani poklon u srcu kutije.'
  },
  {
    icon: '✨',
    title: 'Nova godina',
    description: 'Zlatni sjaj, konfete i omiljene čokoladice u luksuznom pakovanju.'
  },
  {
    icon: '✈️',
    title: 'Ispraćaji',
    description: 'Nezaboravan poklon sa porukama i uspomenama za kolege i prijatelje.'
  }
];

export function HomePage() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.75rem' }}>
      <section className="card" style={{ textAlign: 'center', padding: '2.5rem 1.75rem' }}>
        <span className="badge" style={{ marginBottom: '0.85rem' }}>
          BUM KUTIJE • RUČNI RAD
        </span>
        <h1 className="heading-display" style={{ fontSize: 'clamp(1.75rem, 4vw, 2.7rem)' }}>
          KREATIVNA RADIONICA POKLONA
        </h1>
        <p className="text-muted" style={{ maxWidth: '640px', margin: '0 auto 1.5rem' }}>
          Ručno rađene, unikatne eksplodirajuće poklon kutije koje stvaraju nezaboravne trenutke.
          Sklopi svoju kutiju, plati online i prati izradu u realnom vremenu.
        </p>
        <div style={{ display: 'flex', gap: '0.85rem', justifyContent: 'center', flexWrap: 'wrap' }}>
          <Link to="/konfigurator" className="btn btn-primary">
            Sklopi svoju BUM poklon kutiju →
          </Link>
          <Link to="/prati" className="btn btn-secondary">
            Prati svoju porudžbinu
          </Link>
        </div>
      </section>

      <section className="card">
        <h2 className="heading-serif" style={{ fontSize: '1.6rem' }}>
          Kako radi BUM Kutija?
        </h2>
        <p className="text-muted" style={{ marginTop: 0 }}>
          Kada primalac povuče satensku mašnu i podigne poklopac, stranice kutije se same otvaraju,
          3D pop-up kocke ili leteći leptirovi iskaču uz kišu konfeta, a u sredini čeka centralni
          poklon po tvojoj želji.
        </p>
        <div className="grid-2" style={{ marginTop: '1.25rem' }}>
          {OCCASIONS.map((item) => (
            <div
              key={item.title}
              style={{
                padding: '1.1rem',
                borderRadius: '12px',
                border: '1px solid rgba(223, 186, 104, 0.25)',
                background: 'rgba(14, 10, 24, 0.65)'
              }}
            >
              <div style={{ fontSize: '1.4rem', marginBottom: '0.35rem' }}>{item.icon}</div>
              <h3 className="heading-serif" style={{ fontSize: '1.1rem' }}>
                {item.title}
              </h3>
              <p className="text-muted" style={{ margin: 0, fontSize: '0.92rem' }}>
                {item.description}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h2 className="heading-serif" style={{ fontSize: '1.35rem' }}>
            BUM KUTIJA — Online naručivanje i praćenje
          </h2>
          <p className="text-muted" style={{ margin: 0 }}>
            Transparentan obračun cene u RSD i jasan uvid u svaku fazu: naručeno → plaćeno →
            izrađeno → poslato.
          </p>
        </div>
        <a
          href="https://instagram.com/bum.kutija"
          target="_blank"
          rel="noreferrer"
          className="btn btn-secondary"
        >
          Pogledaj Reels na Instagramu ↗
        </a>
      </section>
    </div>
  );
}
