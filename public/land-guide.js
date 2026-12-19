(() => {
  "use strict";
  const calculator = document.querySelector("[data-land-calculator]");
  if (calculator) {
    const byId = id => document.getElementById(id);
    const area = byId("land-area"), unit = byId("land-unit"), price = byId("land-price");
    const number = new Intl.NumberFormat("en-US", {maximumFractionDigits: 6});
    const dollars = new Intl.NumberFormat("en-US", {style:"currency", currency:"USD", maximumFractionDigits:2});
    const update = () => {
      const a = area.valueAsNumber, p = price.valueAsNumber;
      const ac = unit.value === "sqft" ? a / 43560 : a;
      const sqft = ac * 43560;
      const validArea = Number.isFinite(ac) && ac > 0 && Number.isFinite(sqft);
      const validPrice = Number.isFinite(p) && p >= 0;
      const safe = n => Number.isFinite(n) ? dollars.format(n) : "—";
      byId("calc-acres").textContent = validArea ? (ac < 0.000001 ? "< 0.000001" : number.format(ac)) : "—";
      byId("calc-sqft").textContent = validArea ? (sqft < 0.000001 ? "< 0.000001" : number.format(sqft)) : "—";
      byId("calc-acre-price").textContent = validArea && validPrice ? safe(p / ac) : "—";
      byId("calc-sqft-price").textContent = validArea && validPrice ? safe(p / sqft) : "—";
      const base = "Arithmetic only; not an appraisal or estimate of usable area. Entries stay in this page and are not sent to PORT.";
      byId("calc-message").textContent = !validArea ? "Enter a positive, finite land area. " + base : !validPrice ? "Enter a nonnegative asking price to calculate unit prices. " + base : base;
    };
    calculator.addEventListener("input", update);
    calculator.addEventListener("change", update);
    update();
  }
  const notebook = document.querySelector("[data-parcel-checklist]");
  if (notebook) {
    const boxes = Array.from(notebook.querySelectorAll('input[type="checkbox"]'));
    const progress = document.getElementById("checklist-progress");
    const counter = document.getElementById("checklist-count");
    const update = () => {
      const count = boxes.filter(box => box.checked).length;
      progress.max = boxes.length;
      progress.value = count;
      counter.textContent = count + " of " + boxes.length + " checked";
    };
    notebook.addEventListener("change", update);
    document.getElementById("reset-checklist").addEventListener("click", () => {
      boxes.forEach(box => { box.checked = false; }); update();
    });
    document.getElementById("print-guide").addEventListener("click", () => window.print());
    update();
  }
})();