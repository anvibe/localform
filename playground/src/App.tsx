import { useEffect, useState } from 'react';

function Clock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  return (
    <span className="clock" data-testid="live-clock">
      {now.toLocaleTimeString()}
    </span>
  );
}

function Counter() {
  const [count, setCount] = useState(0);
  return (
    <div className="counter">
      <span className="counter-value" data-testid="counter-value">
        {count}
      </span>
      <button className="btn btn-ghost" data-testid="counter-button" onClick={() => setCount((c) => c + 1)}>
        Increment
      </button>
    </div>
  );
}

const FEATURES = [
  { img: '/card-1.svg', title: 'Brand systems', body: 'Identity, typography and colour systems that scale from a favicon to a billboard.' },
  { img: '/card-2.svg', title: 'Product design', body: 'Interfaces that feel obvious, built with the people who will use them every day.' },
  { img: '/card-3.svg', title: 'Web development', body: 'Fast, accessible websites shipped with modern tooling and a lot of care.' },
];

export function App() {
  const [shuffled, setShuffled] = useState(false);
  const features = shuffled ? [...FEATURES].reverse() : FEATURES;

  return (
    <>
      <header className="site-header">
        <a className="logo" href="#top">
          <span className="logo-mark" />
          Northwind
        </a>
        <nav className="nav">
          <a href="#work">Work</a>
          <a href="#services">Services</a>
          <a href="#about">About</a>
          <a href="https://example.com" className="nav-external">
            Journal
          </a>
        </nav>
        <a className="btn btn-primary btn-small" href="#contact">
          Start a project
        </a>
      </header>

      <main id="top">
        <section className="hero">
          <div className="hero-copy">
            <span className="eyebrow">Independent design studio</span>
            <h1 className="hero-title">Welcome to our studio</h1>
            <p className="hero-lead">
              We help ambitious teams design and build <strong>digital products</strong> people love to use.
            </p>
            <div className="hero-actions">
              <a className="btn btn-primary" href="#contact" data-testid="hero-cta">
                Book a call
              </a>
              <button className="btn btn-secondary" onClick={() => alert('Clicked!')}>
                See our work
              </button>
            </div>
            <p className="hero-meta">
              Local time in Milan: <Clock />
            </p>
          </div>
          <img className="hero-image" src="/hero.svg" alt="Abstract studio artwork" />
        </section>

        <section className="features" id="services">
          <div className="section-head">
            <h2>What we do</h2>
            <button className="btn btn-ghost" onClick={() => setShuffled((s) => !s)} data-testid="shuffle">
              Shuffle cards
            </button>
          </div>
          <div className="feature-grid">
            {features.map((f) => (
              <article className="card" key={f.title}>
                <img src={f.img} alt="" className="card-image" />
                <div className="card-body">
                  <h3 className="card-title">{f.title}</h3>
                  <p className="card-text">{f.body}</p>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="stats">
          <div className="stat">
            <span className="stat-number">120+</span>
            <span className="stat-label">Projects shipped</span>
          </div>
          <div className="stat">
            <span className="stat-number">14</span>
            <span className="stat-label">Years of practice</span>
          </div>
          <div className="stat">
            <span className="stat-number">9</span>
            <span className="stat-label">People in the team</span>
          </div>
          <Counter />
        </section>

        <section className="contact" id="contact">
          <h2>Tell us about your project</h2>
          <form className="contact-form" onSubmit={(e) => e.preventDefault()}>
            <label>
              Email
              <input type="email" name="email" placeholder="you@company.com" />
            </label>
            <label>
              Password
              <input type="password" name="password" defaultValue="not-a-real-password" />
            </label>
            <button className="btn btn-primary" type="submit">
              Send
            </button>
          </form>
        </section>
      </main>

      <footer className="site-footer">
        <p>© 2026 Northwind Studio. Built for testing Localform.</p>
      </footer>
    </>
  );
}
