/* The dashboard root, navigation and filter state stay mounted. */
(() => {
  const root = document.getElementById('root');
  const html = document.documentElement;
  const sheets = [...document.querySelectorAll('[data-dashboard-workbench]')];
  const inGlass = () => html.dataset.dashboardTheme === 'liquid';

  function mount() {
    const sidebar = root.querySelector('.astryxReport > .reportNav');
    if (!sidebar || sidebar.querySelector('.dashboard-theme-control')) return;
    const control = document.createElement('div');
    control.className = 'dashboard-theme-control';
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'dashboard-theme-toggle';
    button.setAttribute('aria-label', '液态玻璃主题');
    button.innerHTML = '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5M3 16l9 5 9-5"/></svg><span>主题</span><span class="dashboard-theme-label"></span>';
    const label = button.querySelector('.dashboard-theme-label');
    function paint() {
      button.setAttribute('aria-pressed', String(inGlass()));
      label.textContent = inGlass() ? '液态玻璃' : '工作台';
      button.title = inGlass() ? '切换到工作台主题' : '切换到液态玻璃主题';
    }
    button.addEventListener('click', () => {
      const next = inGlass() ? 'workbench' : 'liquid';
      html.dataset.dashboardTheme = next;
      sheets.forEach(sheet => { sheet.media = next === 'liquid' ? 'not all' : 'all'; });
      try { localStorage.setItem('platform-dashboard-theme-v1', next); } catch {}
      paint();
      document.dispatchEvent(new Event('dashboard-theme-changed'));
    });
    control.append(button);
    const footer = sidebar.querySelector(':scope > p');
    if (footer) sidebar.insertBefore(control, footer);
    else sidebar.append(control);
    paint();
  }
  new MutationObserver(mount).observe(root, {childList:true, subtree:true});
  mount();
})();
