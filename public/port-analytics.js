(() => {
  const id = document.currentScript?.dataset.project;
  if (!id || !['nationwideport.com','www.nationwideport.com'].includes(location.hostname)
      || location.protocol !== 'https:' || /^\/+(admin|api)(\/|$)/i.test(location.pathname)
      || navigator.globalPrivacyControl || window.clarity) return;

  const key = 'port.analytics.v1';
  let choice;
  try { choice = localStorage.getItem(key); } catch { return; }
  const panel = document.createElement('aside');
  panel.setAttribute('aria-label','Analytics preferences');
  panel.style.cssText = 'position:fixed;bottom:12px;left:12px;max-width:min(380px,calc(100vw - 24px));box-sizing:border-box;padding:18px;background:#14392f;color:white;border-radius:12px;box-shadow:0 4px 24px #0003;font:15px/1.5 system-ui;z-index:9999';
  panel.innerHTML = 'Allow Microsoft Clarity cookies, heatmaps and session replays to help improve PORT? <a style="color:white;text-decoration:underline" href="/privacy/">Privacy</a><br>';
  function start() {
    if (window.clarity) return;
    document.querySelectorAll('form,input,textarea,select,[contenteditable]').forEach(el => el.setAttribute('data-clarity-mask','true'));
    window.clarity = function () { (window.clarity.q ||= []).push(arguments); };
    window.clarity('consentv2',{analytics_Storage:'granted',ad_Storage:'denied'});
    const tag = document.createElement('script');
    tag.async = true;
    tag.src = 'https://www.clarity.ms/tag/' + id;
    document.head.append(tag);
  }
  for (const [label,value] of [['Allow analytics','yes'],['Decline','no']]) {
    const button = document.createElement('button');
    button.textContent = label;
    button.style.cssText = 'margin:12px 8px 0 0;padding:10px 14px;border-radius:6px;border:0;background:white;color:#14392f;cursor:pointer;font:600 14px system-ui';
    button.onclick = () => {
      try { localStorage.setItem(key,value); } catch { panel.remove(); return; }
      panel.remove();
      if (value === 'yes') start();
      else if (window.clarity) {
        window.clarity('consentv2',{analytics_Storage:'denied',ad_Storage:'denied'});
        location.reload();
      }
    };
    panel.append(button);
  }
  const settings = document.createElement('button');
  settings.textContent = 'Analytics preferences';
  settings.style.cssText = 'display:block;margin:12px auto;border:0;padding:10px;background:#fff;color:#14392f;text-decoration:underline;cursor:pointer';
  settings.onclick = () => document.body.append(panel);
  document.body.append(settings);
  if (choice === 'yes') start();
  else if (!choice) settings.click();
})();
