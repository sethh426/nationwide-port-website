import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import "./style.css";

const Arrow = () => <span className="arrow" aria-hidden="true">↗</span>;
const principles = [
  { number:"01", letter:"P", name:"Property", title:"Start with the land.", copy:"Every opportunity begins with a real place. We look at the property itself—its location, characteristics, ownership context, and the facts that matter." },
  { number:"02", letter:"O", name:"Opportunity", title:"See what could be next.", copy:"Land can hold possibilities that are not immediately obvious. We look for meaningful alignment between a property's potential and real buyer interest." },
  { number:"03", letter:"R", name:"Relationships", title:"People make the difference.", copy:"Good outcomes are built through conversations. We bring landowners and potential buyers together with consideration for each person's goals." },
  { number:"04", letter:"T", name:"Trust", title:"Clarity at every step.", copy:"No inflated promises or pressure. We believe in honest communication, clear written terms, appropriate due diligence, and respect for your decision." }
];
function App(){
 const [menuOpen,setMenuOpen]=useState(false);
 const closeMenu=()=>setMenuOpen(false);
 return <main>
  <div className="announcement"><span>PROPERTY <b>·</b> OPPORTUNITY <b>·</b> RELATIONSHIPS <b>·</b> TRUST</span><span>CONNECTING LANDOWNERS NATIONWIDE</span></div>
  <header className="header">
   <a className="brand" href="/" aria-label="PORT home"><img src="/port-wordmark.jpg" alt="PORT Nationwide"/></a>
   <button className="menu-toggle" aria-label={menuOpen?"Close navigation":"Open navigation"} aria-expanded={menuOpen} onClick={()=>setMenuOpen(!menuOpen)}><span/><span/></button>
   <nav className={menuOpen?"navigation navigation-open":"navigation"} aria-label="Main navigation">
    <a href="#about" onClick={closeMenu}>About PORT</a><a href="#principles" onClick={closeMenu}>Our principles</a><a href="#process" onClick={closeMenu}>How it works</a><a className="nav-button" href="#contact" onClick={closeMenu}>Start a conversation <Arrow/></a>
   </nav>
  </header>
  <section className="hero">
   <div className="hero-image" role="img" aria-label="Open American countryside and rolling farmland"><div className="image-label"><span>PORT / NATIONWIDE</span><span>LAND • PEOPLE • POSSIBILITY</span></div></div>
   <div className="hero-content">
    <div className="eyebrow"><i/> A MORE THOUGHTFUL LAND CONNECTION</div>
    <h1>Your land.<br/>Your next <em>move.</em></h1>
    <p className="hero-lead">A thoughtful connection between property owners, real opportunity, and the people who can help move it forward.</p>
    <div className="hero-buttons"><a className="button button-dark" href="#contact">Let's talk about your land <Arrow/></a><a className="quiet-link" href="#about">Discover the PORT approach <span>↓</span></a></div>
    <div className="hero-note"><span/> A NATIONWIDE LAND OPPORTUNITY PROJECT</div>
   </div>
   <div className="hero-stamp"><strong>PORT</strong><span>PROPERTY<br/>OPPORTUNITY<br/>RELATIONSHIPS<br/>TRUST</span></div>
  </section>
  <div className="trust-bar"><span>BUILT ON FOUR PRINCIPLES</span><div>{principles.map(p=><a href="#principles" key={p.letter}><b>{p.letter}</b>{p.name}<span>↗</span></a>)}</div></div>
  <section className="section about" id="about">
   <div className="section-kicker"><span>01</span> THE PORT PERSPECTIVE</div>
   <div className="split-heading"><h2>Land is more than<br/>a piece of <em>property.</em></h2><div className="section-copy"><p className="large-copy">It is a place, an asset, and sometimes the beginning of something new.</p><p>PORT is a nationwide land opportunity project focused on connecting property owners with potential buyers through informed research and straightforward conversations. We work to understand the property, recognize possible paths forward, and help the right people find one another.</p><a className="under-link" href="#process">How we approach every property <Arrow/></a></div></div>
   <div className="wide-landscape"><span>THE BIGGER PICTURE</span><span>PROPERTY / PEOPLE / POSSIBILITY</span></div>
  </section>
  <section className="principles-section" id="principles"><div className="section">
   <div className="section-kicker"><span>02</span> WHAT PORT STANDS FOR</div>
   <div className="principles-intro"><h2>Four principles.<br/><em>One standard.</em></h2><p>Our name is more than an identity. It is the standard behind how we evaluate opportunities, communicate, and build relationships.</p></div>
   <div className="principle-grid">{principles.map(p=><article className="principle-card" key={p.letter}><div className="card-top"><span>{p.number}</span><b>{p.letter}</b></div><h3>{p.name}</h3><h4>{p.title}</h4><p>{p.copy}</p><span className="card-rule"/></article>)}</div>
  </div></section>
  <section className="section process" id="process">
   <div className="section-kicker"><span>03</span> A CLEARER WAY FORWARD</div>
   <div className="process-layout"><div><h2>Good land<br/>conversations<br/><em>start here.</em></h2><p className="process-intro">Every property is different. Our approach is designed to make the first steps understandable, considered, and straightforward.</p></div><div className="steps">
    <article><span>01</span><div><h3>Tell us about the property</h3><p>Start with the location and any details you have. A parcel address or parcel number can help us identify the property.</p></div></article>
    <article><span>02</span><div><h3>We review the opportunity</h3><p>We look at available property information and consider whether there may be a fit with potential buyer interest.</p></div></article>
    <article><span>03</span><div><h3>Discuss possible next steps</h3><p>If there is mutual interest, we can discuss potential terms, questions, and a path forward. Nothing moves ahead without your agreement.</p></div></article>
   </div></div>
  </section>
  <section className="statement"><div className="statement-inner"><div className="eyebrow eyebrow-light"><i/> THE PORT PRINCIPLE</div><p>Opportunity brings people together.<br/><em>Trust moves things forward.</em></p><span>PROPERTY · OPPORTUNITY · RELATIONSHIPS · TRUST</span></div></section>
  <section className="section contact" id="contact"><div className="section-kicker"><span>04</span> YOUR PROPERTY. YOUR NEXT STEP.</div><div className="contact-layout"><h2>Let's start with<br/>a <em>conversation.</em></h2><div><p className="large-copy">Have land you are considering selling, or want to understand whether there may be an opportunity?</p><p>Tell us a little about the property. A conversation is simply a place to begin—not a commitment to sell.</p><div className="contact-status"><i/> DIRECT PROPERTY INQUIRIES ARE COMING SOON</div></div></div></section>
  <footer className="footer"><div className="footer-top"><a className="brand footer-brand" href="/"><img src="/port-wordmark.jpg" alt="PORT Nationwide"/></a><p>Where property and opportunity connect.</p><div className="footer-links"><a href="#about">About PORT</a><a href="#principles">Our principles</a><a href="#process">How it works</a><a href="#contact">Contact</a></div></div><div className="footer-bottom"><span>© {new Date().getFullYear()} PORT. A PROJECT OF INTELLISETH CORPORATION.</span><span>WORKING NATIONWIDE / UNITED STATES</span></div><p className="disclosure">PORT facilitates conversations about potential property transactions. Property reviews are preliminary; no purchase, offer, valuation, or closing is guaranteed. Any proposed transaction is subject to mutually agreed written terms and appropriate due diligence.</p></footer>
 </main>;
}
createRoot(document.getElementById("root")).render(<App/>);
