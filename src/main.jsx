import React from "react";
import { createRoot } from "react-dom/client";
import "./style.css";

const Arrow = () => <span className="arrow" aria-hidden="true">↗</span>;

const principles = [
  { number: "01", letter: "P", name: "Property", title: "Start with the land.", copy: "Every opportunity begins with a real place. We look at the property itself—its location, characteristics, ownership context, and the facts that matter." },
  { number: "02", letter: "O", name: "Opportunity", title: "See what could be next.", copy: "Land can hold possibilities that are not immediately obvious. We look for meaningful alignment between a property's potential and real buyer interest." },
  { number: "03", letter: "R", name: "Relationships", title: "People make the difference.", copy: "Good outcomes are built through conversations. We bring landowners and potential buyers together with consideration for each person's goals." },
  { number: "04", letter: "T", name: "Trust", title: "Clarity at every step.", copy: "No inflated promises or pressure. We believe in honest communication, clear written terms, appropriate due diligence, and respect for your decision." }
];

function App() {
  return (
    <main>
      <div className="topline">
        <span>PROPERTY <i>·</i> OPPORTUNITY <i>·</i> RELATIONSHIPS <i>·</i> TRUST</span>
        <span className="topline-right">A NATIONWIDE LAND CONNECTION</span>
      </div>

      <header className="site-header">
        <a className="brand" href="/" aria-label="PORT home">
          <span className="brand-symbol"><span className="brand-p">P</span><span className="brand-cut" /></span>
          <span className="brand-lockup"><strong>PORT</strong><small>PROPERTY. OPPORTUNITY. CONNECTION.</small></span>
        </a>
        <nav aria-label="Main navigation">
          <a href="#about">Our perspective</a>
          <a href="#principles">Our principles</a>
          <a href="#process">The process</a>
          <a className="nav-cta" href="#contact">Talk about your land <Arrow /></a>
        </nav>
      </header>

      <section className="hero">
        <div className="hero-photo" role="img" aria-label="Expansive American countryside with open land and distant hills">
          <div className="photo-wash" />
          <div className="photo-top"><span>PORT / FIELD JOURNAL</span><span>01 — UNITED STATES</span></div>
          <div className="photo-bottom"><span>LAND IS THE BEGINNING.</span><span>NOT THE WHOLE STORY.</span></div>
        </div>
        <div className="hero-copy">
          <div className="eyebrow"><span /> A BETTER CONNECTION TO LAND</div>
          <h1>Where land<br />meets <em>possibility.</em></h1>
          <p className="hero-description">A thoughtful connection between property owners, real opportunity, and the people who can help move it forward.</p>
          <div className="hero-actions">
            <a className="button button-primary" href="#contact">Start a conversation <Arrow /></a>
            <a className="text-link" href="#about">Discover the PORT approach <span>↓</span></a>
          </div>
          <div className="hero-proof"><span className="proof-line" /> BUILT ON FOUR PRINCIPLES. GUIDED BY PEOPLE.</div>
        </div>
        <div className="hero-index">01 <span>/</span> 04</div>
      </section>

      <section className="value-strip" aria-label="PORT principles">
        {principles.map((item) => <a href="#principles" key={item.letter}><span>{item.letter}</span>{item.name}<b>↗</b></a>)}
      </section>

      <section className="intro section-wrap" id="about">
        <div className="section-label"><span>01</span> THE PORT PERSPECTIVE</div>
        <div className="intro-layout">
          <h2>Land has value.<br /><em>Connection creates</em><br />possibility.</h2>
          <div className="intro-copy">
            <p className="intro-lead">A property is more than an address or a parcel number. It is a place, an asset, and sometimes the beginning of something new.</p>
            <p>PORT is a nationwide land opportunity project focused on connecting property owners with potential buyers through informed research and straightforward conversations. We work to understand the property, recognize possible paths forward, and help the right people find one another.</p>
            <a className="inline-link" href="#process">How we approach every property <Arrow /></a>
          </div>
        </div>
        <div className="land-band">
          <div className="land-band-caption"><span>THE BIGGER PICTURE</span><span>PROPERTY / PEOPLE / POSSIBILITY</span></div>
        </div>
      </section>

      <section className="principles section-wrap" id="principles">
        <div className="section-label"><span>02</span> WHAT PORT STANDS FOR</div>
        <div className="principles-head">
          <h2>Four principles.<br /><em>One standard.</em></h2>
          <p>Our name is more than an identity. It is the standard behind how we evaluate opportunities, communicate, and build relationships.</p>
        </div>
        <div className="principle-list">
          {principles.map((item) => (
            <article className="principle-row" key={item.letter}>
              <div className="principle-index">{item.number}</div>
              <div className="principle-letter">{item.letter}</div>
              <div className="principle-name"><h3>{item.name}</h3><span>{item.title}</span></div>
              <p>{item.copy}</p>
              <span className="principle-mark">↗</span>
            </article>
          ))}
        </div>
      </section>

      <section className="process section-wrap" id="process">
        <div className="section-label"><span>03</span> A CLEARER WAY FORWARD</div>
        <div className="process-grid">
          <div className="process-heading">
            <h2>Good land<br />conversations<br /><em>start here.</em></h2>
            <p>Every property is different. Our approach is designed to make the first steps understandable, considered, and straightforward.</p>
          </div>
          <div className="steps">
            <article><span>01</span><div><h3>Tell us about the property</h3><p>Start with the location and any details you have. A parcel address or parcel number can help us identify the property.</p></div></article>
            <article><span>02</span><div><h3>We review the opportunity</h3><p>We look at available property information and consider whether there may be a fit with potential buyer interest.</p></div></article>
            <article><span>03</span><div><h3>Discuss possible next steps</h3><p>If there is mutual interest, we can discuss potential terms, questions, and a path forward. Nothing moves ahead without your agreement.</p></div></article>
          </div>
        </div>
      </section>

      <section className="closing">
        <div className="closing-orbit orbit-one" /><div className="closing-orbit orbit-two" />
        <div className="closing-content">
          <div className="eyebrow eyebrow-light"><span /> THE PORT PRINCIPLE</div>
          <p>Opportunity brings people together.<br /><em>Trust moves things forward.</em></p>
          <span>PROPERTY · OPPORTUNITY · RELATIONSHIPS · TRUST</span>
        </div>
      </section>

      <section className="contact section-wrap" id="contact">
        <div className="section-label"><span>04</span> YOUR PROPERTY. YOUR NEXT STEP.</div>
        <div className="contact-layout">
          <h2>Let's start<br />with a <em>conversation.</em></h2>
          <div className="contact-copy">
            <p className="contact-lead">Have land you are considering selling, or want to understand whether there may be an opportunity?</p>
            <p>Tell us a little about the property. A conversation is simply a place to begin—not a commitment to sell.</p>
            <div className="contact-status"><span /> DIRECT PROPERTY INQUIRIES ARE COMING SOON</div>
          </div>
        </div>
        <div className="contact-foot"><span>WHERE PROPERTY AND OPPORTUNITY CONNECT.</span><span>WORKING NATIONWIDE / UNITED STATES</span></div>
      </section>

      <footer className="footer">
        <div className="footer-main">
          <a className="brand brand-footer" href="/" aria-label="PORT home">
            <span className="brand-symbol"><span className="brand-p">P</span><span className="brand-cut" /></span>
            <span className="brand-lockup"><strong>PORT</strong><small>PROPERTY. OPPORTUNITY. CONNECTION.</small></span>
          </a>
          <p>Where property and opportunity connect.</p>
          <div className="footer-links"><a href="#about">Our perspective</a><a href="#principles">Our principles</a><a href="#process">How it works</a><a href="#contact">Contact</a></div>
        </div>
        <div className="footer-bottom"><span>© {new Date().getFullYear()} PORT. A PROJECT OF INTELLISETH CORPORATION.</span><span>PROPERTY · OPPORTUNITY · RELATIONSHIPS · TRUST</span></div>
      </footer>
      <div className="disclosure">PORT facilitates conversations about potential property transactions. Property reviews are preliminary; no purchase, offer, valuation, or closing is guaranteed. Any proposed transaction is subject to mutually agreed written terms and appropriate due diligence.</div>
    </main>
  );
}

createRoot(document.getElementById("root")).render(<App />);
