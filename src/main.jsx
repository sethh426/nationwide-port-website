import React from "react";
import { createRoot } from "react-dom/client";
import "./style.css";

function App() {
  return (
    <main>
      <header className="site-header">
        <a className="brand" href="#" aria-label="PORT Connect home">
          <span className="brand-mark">P<span>·</span></span>
          <span className="brand-name">PORT<span>CONNECT</span></span>
        </a>
        <nav aria-label="Main navigation">
          <a href="#approach">Our approach</a>
          <a href="#process">How it works</a>
          <a className="nav-cta" href="#contact">Discuss your land <span>↗</span></a>
        </nav>
      </header>

      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow"><span className="eyebrow-line" /> PROPERTY · OPPORTUNITY · RELATIONSHIPS · TRUST</p>
          <h1>Land has a<br /><em>next chapter.</em></h1>
          <p className="hero-lede">A thoughtful connection between landowners and the people looking for the right piece of property.</p>
          <div className="hero-actions">
            <a className="button button-dark" href="#contact">Start a conversation <span>↗</span></a>
            <a className="text-link" href="#process">See how it works <span>↓</span></a>
          </div>
          <div className="hero-note"><span className="note-dot" /> A straightforward, no-pressure first conversation.</div>
        </div>
        <div className="hero-art" aria-label="Abstract landscape-inspired PORT graphic">
          <div className="art-topline"><span>PORT / 001</span><span>PROPERTY CONNECTIONS</span></div>
          <div className="sun"></div>
          <div className="land-shape land-back"></div>
          <div className="land-shape land-front"></div>
          <div className="art-coordinate">A BETTER WAY<br />FORWARD.</div>
          <div className="art-bottom"><span>WHERE PROPERTY<br />AND OPPORTUNITY CONNECT.</span><span>EST. 2026</span></div>
        </div>
        <div className="hero-index">01 <span>—</span> NATIONWIDE LAND CONNECTIONS</div>
      </section>

      <section className="intro" id="approach">
        <div className="section-label">01 / THE PORT APPROACH</div>
        <div className="intro-content">
          <h2>Good land decisions<br />start with a <em>good connection.</em></h2>
          <div className="intro-text">
            <p>Whether you own vacant land or are exploring a property opportunity, the first step should be a clear conversation—not pressure or promises.</p>
            <p>PORT Connect works to understand the property, the owner's goals, and whether there may be a practical path forward.</p>
          </div>
        </div>
      </section>

      <section className="values">
        <article><span>01</span><h3>Property</h3><p>Every conversation begins with the land itself: its location, characteristics, and possibilities.</p></article>
        <article><span>02</span><h3>Opportunity</h3><p>We look for a realistic fit between a property, its owner, and potential interest.</p></article>
        <article><span>03</span><h3>Relationships</h3><p>Clear communication and respect for each owner's priorities come first.</p></article>
        <article><span>04</span><h3>Trust</h3><p>No guaranteed offers or pressure. Just honest conversations and transparent next steps.</p></article>
      </section>

      <section className="process" id="process">
        <div className="section-label">02 / A CLEARER PROCESS</div>
        <div className="process-heading"><h2>Simple by design.<br /><em>Thoughtful by nature.</em></h2><p>Every property is different. These are the usual first steps—not a promise that every property will be purchased.</p></div>
        <div className="steps">
          <article><span>01</span><div><h3>Tell us about the land</h3><p>Share the location and any details you have. You don't need to know every answer to start.</p></div></article>
          <article><span>02</span><div><h3>We review the details</h3><p>We consider the property's characteristics and whether there may be a potential fit.</p></div></article>
          <article><span>03</span><div><h3>Discuss possible next steps</h3><p>If there is mutual interest, we can discuss terms and a path for independent review before any agreement.</p></div></article>
        </div>
      </section>

      <section className="contact" id="contact">
        <div className="contact-top"><span>03 / START HERE</span><span>NO PRESSURE. JUST A CONVERSATION.</span></div>
        <div className="contact-main">
          <h2>Have land on<br />your <em>mind?</em></h2>
          <div className="contact-side">
            <p>Tell us a little about the property. We'll use that information to understand your inquiry and determine whether a conversation makes sense.</p>
            <a className="button button-light" href="mailto:hello@nationwideport.com?subject=Land%20inquiry">Email PORT Connect <span>↗</span></a>
            <small>Replace this contact address with your verified business email before launch.</small>
          </div>
        </div>
        <div className="contact-bottom"><span>PROPERTY · OPPORTUNITY · RELATIONSHIPS · TRUST</span><span>UNITED STATES / NATIONWIDE</span></div>
      </section>

      <footer>
        <a className="brand brand-footer" href="#"><span className="brand-mark">P<span>·</span></span><span className="brand-name">PORT<span>CONNECT</span></span></a>
        <p>Where property and opportunity connect.</p>
        <span className="copyright">© {new Date().getFullYear()} PORT Connect. All rights reserved.</span>
      </footer>
    </main>
  );
}

createRoot(document.getElementById("root")).render(<App />);