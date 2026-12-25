(function () {
  const listEl = document.getElementById('live-streamers');
  const countEl = document.getElementById('live-count');

  function renderLiveList(items) {
    if (!listEl || !countEl) return;
    const list = Array.isArray(items) ? items : [];
    countEl.textContent = `${list.length} متصل`;

    if (list.length === 0) {
      listEl.innerHTML = '<p class="muted">لا يوجد بث حالياً</p>';
      return;
    }

    listEl.innerHTML = list.map((item) => {
      const name = String(item.username || item.displayName || 'مذيع');
      const code = String(item.roomCode || '');
      const game = item.gameType === 'roulette' ? 'الروليت' : 'قريباً';
      return `
        <div class="live-item">
          <div>
            <strong>${escapeHtml(name)}</strong>
            <span class="muted"> — غرفة ${escapeHtml(code)} (${escapeHtml(game)})</span>
          </div>
          ${code ? `<a class="btn btn-outline" href="roulette.html?code=${encodeURIComponent(code)}">دخول الغرفة</a>` : ''}
        </div>
      `;
    }).join('');
  }

  function escapeHtml(str) {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  async function loadLiveStreamers() {
    try {
      const res = await fetch('/api/public/live-streamers', { credentials: 'include' });
      if (!res.ok) {
        renderLiveList([]);
        return;
      }
      const data = await res.json();
      renderLiveList(data.streamers || []);
    } catch (_) {
      renderLiveList([]);
    }
  }

  loadLiveStreamers();

  if (typeof io === 'function') {
    const socket = io();
    socket.on('live_streamers_update', (streamers) => {
      renderLiveList(streamers);
    });
  }
})();
