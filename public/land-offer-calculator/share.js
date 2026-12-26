const byId = id => document.getElementById(id);
function copy(button, value, status) {
  byId(button).onclick = async () => {
    try {
      await navigator.clipboard.writeText(value);
      byId(status).textContent = 'Copied';
    } catch {
      window.prompt('Select and copy', value);
    }
  };
}
copy('share','https://nationwideport.com/land-offer-calculator/?utm_source=share','status');
copy('copy', byId('embed').value,'feedback');
