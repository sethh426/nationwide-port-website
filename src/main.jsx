import React from "react";
import { createRoot } from "react-dom/client";
import "./style.css";

const Arrow = () => <span className="arrow" aria-hidden="true">↗</span>;

function App() {
  return (
    <main>
      <div className="announcement">
        <span>PROPERTY · OWNERSHIP · RESEARCH · TRANSACTIONS</span>
        <span>LAND CONNECTIONS, NATIONWIDE <i>✳</i></span>
      </div>

      <header className="site-header">
        <a className="brand" href="#" aria-label="PORT home">
          <span className="brand-symbol">P<span>/</span></span>
          <span className="brand-word">PORT</span>
        </a>
        <nav aria-label="Main navigation">
          <a href="#approach">Our approach</a>
          <a href="#process">How it works</a>
          <a href="#principles">What guides us</a>
          <a className="nav-button" href="#contact">Discuss your land <Arrow /></a>
        </nav>
      </header>

      <section className="hero">
        <div className="hero-image" role="img" aria-label="Open rolling countryside and undeveloped land">
          <div className="hero-image-shade" />
          <div className="image-index">FIELD NOTES / 001 <span>LAND. WITH POSSIBILITY.</span></div>
          <div className="image-caption">A DIFFERENT POINT OF VIEW</div>
        </div>
        <div className="hero-content">
          <p className="eyebrow"><span className="eyebrow-rule" /> A MORE CONSIDERED APPROACH TO LAND</p>
          <h1>Your land.<br /><em>Your next move.</em></h1>
          <div className="hero-bottom">
            <p>Every property has a story. We help landowners explore what could come next—with a clear conversation, thoughtful review, and room to decide.</p>
            <a className="button button-dark" href="#contact">Start a conversation <Arrow /></a>
          </div>
          <div className="hero-footnote"><span className="status-dot" /> NO PRESSURE. NO PROMISES. JUST A PLACE TO START.</div>
        </div>
        <div className="hero-side-note">PORT <span>—</span> UNITED STATES</div>
      </section>

      <div className="ticker" aria-label="PORT values">
        <span>PROPERTY</span><b>✳</b><span>OWNERSHIP</span><b>✳</b><span>RESEARCH</span><b>✳</b><span>TRANSACTIONS</span><b>✳</b><span>PROPERTY</span>
      </div>

      <section className="approach section-pad" id="approach">
        <div className="section-kicker"><span>01</span> / THE PORT PERSPECTIVE</div>
        <div className="approach-grid">
          <h2>Land is more than<br />a line on a <em>map.</em></h2>
          <div className="approach-copy">
            <p className="lead">It can be a legacy, an opportunity, a responsibility—or simply something you're ready to move on from.</p>
            <p>We believe a property conversation should begin by understanding the owner. PORT brings landowners and potential property buyers into a more thoughtful conversation, with clarity about the process and no pressure to move forward.</p>
            <a className="underlined-link" href="#process">A clearer way to begin <Arrow /></a>
          </div>
        </div>
        <div className="approach-image">
          <div className="approach-image-label">THE LAND TELLS PART OF THE STORY.</div>
          <div className="approach-image-number">02 / 04</div>
        </div>
      </section>

      <section className="principles section-pad" id="principles">
        <div className="section-kicker"><span>02</span> / WHAT GUIDES US</div>
        <div className="principles-heading">
          <h2>Four principles.<br /><em>One purpose.</em></h2>
          <p>PORT brings the essential parts of a thoughtful land transaction into one place.</p>
        </div>
        <div className="principle-grid">
          <article><span>01 / P</span><h3>Property</h3><p>Start with the facts on the ground: the land, its location, and the details that make it unique.</p></article>
          <article><span>02 / O</span><h3>Ownership</h3><p>Keep the property owner at the center of every conversation, with their goals and decisions respected.</p></article>
          <article><span>03 / R</span><h3>Research</h3><p>Look beyond the surface—review parcel details, location, access, and potential buyer interest.</p></article>
          <article><span>04 / T</span><h3>Transactions</h3><p>Move carefully from conversation to possible terms, with clear written agreements and due diligence.</p></article>
        </div>
      </section>

      <section className="process section-pad" id="process">
        <div className="section-kicker"><span>03</span> / HOW IT WORKS</div>
        <div className="process-layout">
          <div className="process-intro">
            <h2>A good first step<br />is a <em>conversation.</em></h2>
            <p>No complicated pitch. No expectation that you have everything figured out. Just a practical way to understand whether there may be a fit.</p>
            <a className="button button-outline" href="#contact">Talk with PORT <Arrow /></a>
          </div>
          <div className="process-steps">
            <article><span>01</span><div><h3>Tell us about your property</h3><p>Share the location and whatever details you know. A parcel address or parcel number is a helpful place to begin.</p></div></article>
            <article><span>02</span><div><h3>We take a closer look</h3><p>We review the information and consider whether the property may align with an opportunity or potential buyer interest.</p></div></article>
            <article><span>03</span><div><h3>Explore the options</h3><p>If there is mutual interest, we can discuss possible terms and next steps. You have time to ask questions and seek independent advice.</p></div></article>
          </div>
        </div>
      </section>

      <section className="statement">
        <div className="statement-mark">“</div>
        <p>The right outcome starts<br />with the <em>right conversation.</em></p>
        <span>PORT / PROPERTY · OWNERSHIP · RESEARCH · TRANSACTIONS</span>
      </section>

      <section className="contact section-pad" id="contact">
        <div className="section-kicker"><span>04</span> / WHEN YOU'RE READY</div>
        <div className="contact-grid">
          <h2>Let's talk<br />about <em>your land.</em></h2>
          <div className="contact-copy">
            <p className="lead">A property inquiry doesn't commit you to anything. It simply opens the door to a conversation.</p>
            <p>We're preparing our direct inquiry channel. In the meantime, you can return here as we complete the contact details and property submission process.</p>
            <div className="contact-note"><span className="status-dot" /> INQUIRY CHANNEL COMING SOON</div>
          </div>
        </div>
        <div className="contact-bottom"><span>WHERE PROPERTY AND OPPORTUNITY CONNECT.</span><span>UNITED STATES / NATIONWIDE</span></div>
      </section>

      <footer className="footer">
        <a className="brand brand-footer" href="#"><span className="brand-symbol">P<span>/</span></span><span className="brand-word">PORT</span></a>
        <p>Where property and opportunity connect.</p>
        <div className="footer-links" aria-label="More about PORT"><a href="/landowners/">Landowner guide</a><a href="/how-it-works/">How it works</a><a href="/property-research/">Property research</a><a href="/about/">About PORT</a></div><div className="footer-right"><span>© {new Date().getFullYear()} PORT</span><span>Property · Ownership · Research · Transactions</span></div>
      </footer>
      <div className="disclosure">PORT facilitates conversations about potential property transactions. Property reviews are preliminary, and no purchase, offer, valuation, or closing is guaranteed. Any proposed transaction is subject to mutually agreed written terms and appropriate due diligence.</div>
    </main>
  );
}

createRoot(document.getElementById("root")).render(<App />);
