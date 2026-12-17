// Social views live outside the canvas. Only a visible lobby subscribes to public messages and deals.
export function community(root, store, { player, visit, trade, updateDeals, notify, login, isHost }) {
  const $ = (s) => root.querySelector(s),
    modal = $('#social');
  modal.innerHTML = `<div class="social-top"><div><small>XU VUI · THỢ MỎ</small><h2>Cộng đồng</h2></div>
 <button class="close" aria-label="Về mỏ">×</button></div>
 <div class="social-tabs"><button id="lobby-tab">Sảnh chung</button><button id="friend-tab">Bạn bè</button><button id="return-mine">Về mỏ riêng</button></div>
 <p role="status" id="social-status"></p>
 <section id="public-hall" hidden>
 <div class="hall-head"><b id="online-count"></b><span id="idle-note">Tự rời sau 5 phút không thao tác</span><button id="trade-open">Trao đổi</button></div>
 <div id="trade-alert" hidden></div>
 <div class="hall-columns">
 <div class="conversation"><div id="chats" role="log"></div>
 <form id="chat-form"><input required maxlength="100" aria-label="Tin nhắn chung" placeholder="Trò chuyện · mỗi 5 giây"><button>Gửi</button></form></div>
 <div class="members"><input type="search" id="member-filter" placeholder="Tìm người trong sảnh" aria-label="Tìm người trong sảnh"><div id="hall-members"></div></div>
 </div></section>
 <section id="connections" hidden><form id="friend-form"><input required maxlength="15" aria-label="Tên bạn" placeholder="Tên thợ mỏ"><button>Kết bạn</button></form>
 <div id="link-list"></div>
 <section id="direct" hidden><button id="dm-back">‹ Bạn bè</button> <b id="dm-title"></b><div id="dm-log" role="log"></div>
 <form id="dm-form"><input required maxlength="100" aria-label="Tin nhắn riêng" placeholder="Tin nhắn riêng"><button>Gửi</button></form></section></section>`;
  const status = $('#social-status'),
    uid = store?.uid;
  let links = [],
    members = {},
    token = null,
    thread = null,
    stopThread,
    stops = [],
    rawOffers = [],
    lastSent = 0,
    deadline = 0,
    flushed = 0,
    changed = 0,
    timer,
    version = 0,
    busy = false,
    tab = '';
  const el = (tag, text) => {
    const n = document.createElement(tag);
    n.textContent = text;
    return n;
  };
  const btn = (text, fn) => {
    const b = el('button', text);
    b.type = 'button';
    b.onclick = () => attempt(fn);
    return b;
  };
  function error(e) {
    status.textContent =
      e.code === 'permission-denied'
        ? 'Kiểm tra quyền truy cập, thời gian chờ và trạng thái người chơi.'
        : e.message;
  }
  async function attempt(fn) {
    if (busy) return;
    busy = true;
    status.textContent = '';
    try {
      await fn();
    } catch (e) {
      error(e);
    } finally {
      busy = false;
    }
  }
  const active = () => Object.keys(members).filter((id) => store.alive(members[id]));
  function drawLog(node, messages) {
    const bottom = node.scrollHeight - node.scrollTop - node.clientHeight < 48;
    node.replaceChildren();
    if (!messages.length) node.append(el('p', 'Hãy mở đầu cuộc trò chuyện!'));
    for (const m of messages) {
      const row = el('p', ''),
        stamp =
          m.at?.toDate?.().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) || '';
      if (m.uid === uid) row.classList.add('mine-message');
      row.append(el('small', stamp + ' '), el('b', m.name + ' '), document.createTextNode(m.text));
      node.append(row);
    }
    if (bottom) node.scrollTop = node.scrollHeight;
  }
  function drawMembers() {
    const list = $('#hall-members'),
      filter = $('#member-filter').value.trim().toLowerCase(),
      users = active();
    $('#online-count').textContent = users.length + '/100 đang ở sảnh';
    list.replaceChildren();
    for (const id of users.sort((a, b) => members[a].name.localeCompare(members[b].name, 'vi'))) {
      const name = members[id].name;
      if (!name.toLowerCase().includes(filter)) continue;
      const item = el('article', '');
      item.append(el('strong', name));
      if (id === uid) item.append(el('small', 'Bạn'));
      else {
        const link = links.find((l) => l.other === id);
        if (!link) item.append(btn('Kết bạn', () => store.addFriend(name)));
        else item.append(el('small', link.status === 'friends' ? 'Bạn bè' : 'Đang chờ'));
        item.append(btn('Đổi', () => trade(name)));
      }
      list.append(item);
    }
    if (!list.children.length) list.append(el('p', 'Không có tên phù hợp.'));
  }
  function closeThread() {
    stopThread?.();
    stopThread = null;
    thread = null;
    $('#direct').hidden = true;
    $('#friend-form').hidden = $('#link-list').hidden = false;
    $('#dm-log').replaceChildren();
    $('#dm-form input').value = '';
  }
  function message(link) {
    closeThread();
    thread = link;
    $('#direct').hidden = false;
    $('#friend-form').hidden = $('#link-list').hidden = true;
    $('#dm-title').textContent = link.name;
    stopThread = store.direct(link.id, (ms) => drawLog($('#dm-log'), ms), error);
  }
  function drawLinks() {
    if (thread && !links.some((l) => l.id === thread.id && l.status === 'friends')) closeThread();
    const list = $('#link-list');
    list.replaceChildren();
    for (const l of links) {
      const item = el('article', ''),
        copy = el('div', '');
      item.append(copy);
      copy.append(el('strong', l.name));
      if (l.status === 'pending') {
        copy.append(el('small', l.incoming ? 'Muốn kết bạn với bạn' : 'Đã gửi lời mời'));
        if (l.incoming) item.append(btn('Đồng ý', () => store.acceptFriend(l.id)));
        item.append(btn(l.incoming ? 'Từ chối' : 'Thu hồi', () => store.removeFriend(l.id)));
      } else {
        const invited =
          player().room !== l.other && l.invite && l.invite.toMillis() + 300000 > store.now();
        if (invited) {
          copy.append(el('small', 'Mời bạn vào mỏ'));
          item.className = 'invited';
        }
        item.append(btn('Nhắn tin', () => message(l)));
        if (isHost())
          item.append(
            btn('Mời vào mỏ', async () => {
              await store.inviteFriend(l);
              status.textContent = 'Đã mời ' + l.name + ' vào mỏ của bạn.';
            }),
          );
        if (player().room !== l.other)
          item.append(btn(invited ? 'Nhận lời' : 'Vào mỏ', () => visit(l.other)));
        item.append(
          btn('Hủy kết bạn', () => {
            if (confirm('Hủy kết bạn với ' + l.name + '?')) return store.removeFriend(l.id);
          }),
        );
      }
      list.append(item);
    }
    if (!links.length) list.append(el('p', 'Chưa có bạn. Nhập tên thợ mỏ hoặc kết bạn từ sảnh chung.'));
  }
  function setOffers() {
    updateDeals(
      rawOffers.filter(
        (t) =>
          t.aJoined &&
          t.bJoined &&
          [t.a, t.b].every(
            (id, i) => store.alive(members[id]) && members[id].joined.isEqual(i ? t.bJoined : t.aJoined),
          ),
      ),
    );
  }
  function leave() {
    version++;
    clearInterval(timer);
    stops.splice(0).forEach((stop) => stop());
    closeThread();
    if (token) {
      token = null;
      store.leaveLobby().catch(() => {});
    }
    members = {};
    rawOffers = [];
    updateDeals([]);
    $('#chats').replaceChildren();
    $('#hall-members').replaceChildren();
    $('#chat-form input').value = '';
    $('#member-filter').value = '';
    $('#public-hall').hidden = $('#connections').hidden = true;
    tab = '';
  }
  function kick(reason) {
    if (!modal.open) return;
    if ($('#booth-dialog').open) $('#booth-dialog').close();
    close();
    notify(reason);
  }
  function close() {
    leave();
    modal.close();
  }
  function tick() {
    if (!token) return;
    const now = Date.now(),
      idle = Math.ceil((deadline - now) / 1000);
    if (idle <= 0) return kick('Đã rời sảnh sau 5 phút không thao tác.');
    $('#idle-note').textContent =
      idle <= 30 ? 'Sẽ rời sảnh sau ' + idle + ' giây' : 'Tự rời sau 5 phút không thao tác';
    const wait = Math.ceil((lastSent + 5000 - store.now()) / 1000),
      send = $('#chat-form button');
    send.disabled = wait > 0;
    send.textContent = wait > 0 ? wait + 's' : 'Gửi';
    if (active().length !== online) {
      online = active().length;
      drawMembers();
      setOffers();
    }
    if (changed > flushed && (now - changed >= 1600 || now - flushed >= 25000)) {
      flushed = now;
      const key = version;
      store.touchLobby().catch(() => {
        if (version === key) kick('Phiên sảnh đã hết hạn.');
      });
    }
  }
  let online = 0;
  function activity(e) {
    if (!token || !e.isTrusted) return;
    if (Date.now() >= deadline) return tick();
    changed = Date.now();
    deadline = changed + 300000;
  }
  const events = ['keydown', 'pointerdown', 'input', 'wheel', 'touchmove'];
  for (const e of events) root.addEventListener(e, activity, true);
  document.addEventListener('visibilitychange', tick);
  window.addEventListener('pagehide', close);
  let joining = Promise.resolve();
  async function open(which = 'hall') {
    if (!modal.open) modal.showModal();
    if (tab === which) return;
    leave();
    tab = which;
    const key = version;
    $('#return-mine').hidden = !store || isHost();
    $('#lobby-tab').setAttribute('aria-pressed', String(which === 'hall'));
    $('#friend-tab').setAttribute('aria-pressed', String(which === 'friends'));
    status.textContent = '';
    if (!store) {
      status.textContent = 'Đăng nhập Google và kết nối Firestore để kết bạn, nhắn tin và đào chung. ';
      if (login)
        status.append(
          btn('Đăng nhập Google', () => {
            close();
            login();
          }),
        );
      return;
    }
    if (which === 'friends') {
      $('#connections').hidden = false;
      drawLinks();
      return;
    }
    status.textContent = 'Đang vào sảnh…';
    try {
      // Serialize rapid tab switches so a late join cannot close the newer seat.
      const request = joining.then(async () => {
        if (version !== key) return;
        const session = await store.enterLobby();
        if (version !== key) {
          await store.leaveLobby();
          return;
        }
        return session;
      });
      joining = request.catch(() => {});
      const session = await request;
      if (!session || version !== key) return;
      token = session.joined;
      members = session.members;
      lastSent = session.last;
      deadline = Date.now() + 300000;
      changed = flushed = Date.now();
      status.textContent = '';
      $('#public-hall').hidden = false;
      online = active().length;
      drawMembers();
      const lost = (e) => {
        if (key === version) kick('Đã mất kết nối sảnh. Vui lòng vào lại.');
      };
      stops.push(
        store.lobbyMembers((data) => {
          if (version !== key) return;
          if (!data[uid]?.joined.isEqual(token)) return kick('Phiên sảnh đã kết thúc.');
          members = data;
          drawMembers();
          setOffers();
        }, lost),
        store.messages((ms) => drawLog($('#chats'), ms), lost),
        store.offers((ts) => {
          rawOffers = ts;
          setOffers();
        }, lost),
      );
      timer = setInterval(tick, 250);
      tick();
    } catch (e) {
      if (version === key) {
        leave();
        error(e);
      }
    }
  }
  $('#social .close').onclick = close;
  modal.oncancel = (e) => {
    e.preventDefault();
    close();
  };
  $('#lobby-tab').onclick = () => open('hall');
  $('#friend-tab').onclick = () => open('friends');
  $('#return-mine').onclick = () => attempt(() => visit(uid));
  $('#member-filter').oninput = drawMembers;
  $('#trade-open').onclick = () => trade('');
  $('#dm-back').onclick = closeThread;
  for (const [id, submit] of [
    [
      'friend-form',
      async (text) => {
        await store.addFriend(text);
        status.textContent = 'Đã gửi lời mời.';
      },
    ],
    ['dm-form', (text) => store.whisper(thread.id, player().name, text)],
    [
      'chat-form',
      async (text) => {
        if (!token || Date.now() >= deadline) return tick();
        await store.send(player().name, text);
        lastSent = store.now();
        tick();
      },
    ],
  ]) {
    const form = $('#' + id);
    form.onsubmit = (e) => {
      e.preventDefault();
      attempt(async () => {
        const input = form.querySelector('input');
        await submit(input.value.trim().normalize('NFC'));
        input.value = '';
      });
    };
  }
  const stopLinks = store?.links((rows) => {
    links = rows;
    const n = rows.filter(
      (l) =>
        (l.incoming && l.status === 'pending') ||
        (l.invite && l.invite.toMillis() + 300000 > store.now() && player().room !== l.other),
    ).length;
    $('#community-open').dataset.tab = n ? 'friends' : 'hall';
    $('#community-open').textContent = n ? 'Bạn bè (' + n + ')' : 'Cộng đồng';
    if (tab === 'friends') drawLinks();
    if (token) drawMembers();
  }, error);
  return {
    open,
    close,
    get inside() {
      return !!token;
    },
    get visible() {
      return modal.open;
    },
    get friends() {
      return links;
    },
    destroy() {
      close();
      stopLinks?.();
      for (const e of events) root.removeEventListener(e, activity, true);
      document.removeEventListener('visibilitychange', tick);
      window.removeEventListener('pagehide', close);
    },
  };
}
