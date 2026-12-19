// PORT's public site is delivered as complete HTML so navigation and content
// remain available before JavaScript loads and to search crawlers.
const menu = document.querySelector('.mobile-menu');
if (menu) {
  menu.addEventListener('click', event => {
    if (event.target.closest('a')) menu.open = false;
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menu.open) {
      menu.open = false;
      menu.querySelector('summary').focus();
    }
  });
  document.addEventListener('click', event => {
    if (menu.open && !menu.contains(event.target)) menu.open = false;
  });
}

const inquiry = document.querySelector('#land-inquiry');
if (inquiry) {
  const status = document.querySelector('#inquiry-status');
  const role = inquiry.elements.role;
  const location = inquiry.elements.property;
  const label = inquiry.querySelector('label[for="inquiry-property"]');
  function syncRole() {
    label.textContent = role.value === 'builder' ? 'Where are you looking to buy?'
      : role.value === 'landowner' ? 'Where is the land?' : 'Property location or markets of interest';
    location.placeholder = role.value === 'builder'
      ? 'Cities, counties, or states'
      : 'City and state, address, or parcel number';
  }
  role.addEventListener('change', syncRole);
  document.querySelectorAll('[data-inquiry-role]').forEach(link => {
    link.addEventListener('click', () => {
      role.value = link.dataset.inquiryRole;
      syncRole();
      role.focus({ preventScroll: true });
    });
  });
  syncRole();
  const button = inquiry.querySelector('button[type="submit"]');
  inquiry.addEventListener('submit', async event => {
    event.preventDefault();
    if (button.disabled) return;
    button.disabled = true;
    status.dataset.error = 'false';
    status.textContent = 'Sending your inquiry…';
    try {
      const response = await fetch(inquiry.action, {
        method: 'POST',
        headers: { Accept: 'application/json' },
        body: new URLSearchParams(new FormData(inquiry)),
        signal: AbortSignal.timeout(30000)
      });
      if (!(response.headers.get('content-type') || '').includes('application/json')) {
        if (response.status === 429) throw new Error('Too many inquiries were sent. Wait a minute and try again.');
        throw new Error('PORT couldn’t confirm receipt. Please try again shortly.');
      }
      const result = await response.json();
      if (!response.ok || result.ok !== true) {
        throw new Error(result.message || 'PORT couldn’t confirm receipt. Please try again shortly.');
      }
      inquiry.reset();
      syncRole();
      status.textContent = 'Thanks. PORT received your property inquiry.';
    } catch (error) {
      status.dataset.error = 'true';
      status.textContent = error.name === 'TypeError' || error.name === 'TimeoutError'
        ? 'PORT couldn’t confirm receipt. Please try again shortly.'
        : error.message;
    } finally {
      button.disabled = false;
      status.focus();
    }
  });
}
