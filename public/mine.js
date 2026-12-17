import {
  start,
  epoch,
  terrain,
  PERIOD,
  stock,
  apply,
  names,
  tier,
  prices,
  stats,
  sale,
  picks,
  cost,
  validName,
  times,
  validChat,
} from './mine-core.js?v=9';
import { mineStore } from './mine-store.js?v=9';
import { world, monsters } from './mine-world.js?v=9';
import { draw, icon, shops, npcs } from './mine-art.js?v=9';

const fmt = (n) => n.toLocaleString('vi-VN');
const el = (tag, text) => {
  const e = document.createElement(tag);
  if (text != null) e.textContent = text;
  return e;
};
function button(text, action) {
  const b = el('button', text);
  b.type = 'button';
  b.onclick = action;
  return b;
}
const failure = (e) =>
  e.code === 'permission-denied'
    ? 'Máy chủ từ chối thao tác. Kiểm tra Rules, số dư, ô trống và trang bị đang mặc.'
    : e.message;
export function mountMine(root, cloud, login, refresh, signed) {
  root.innerHTML = `<div class="mine-title"><a href="#home">‹ Trang chủ</a><h1>Mỏ khoáng sản</h1></div>
 <div id="mode"></div><div id="mine-loading">Đang mở đường vào mỏ…</div>
 <div class="mine-grid" hidden>
 <header class="mine-bar">
 <a href="#home" aria-label="Trang chủ"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M2 11 12 2l10 9h-3v10h-5v-7h-4v7H5V11Z"/></svg>Trang chủ</a>
 <strong id="room-no"></strong><time id="mine-clock" title="Thời gian đến khi làm mới mỏ"></time><b id="purse"></b>
 <button id="map-open">Bản đồ</button><button id="preferences" aria-label="Cài đặt">⚙</button>
 <button id="gift-open">Giftcode</button>
 <button id="camp-open">Trại & chat</button>
 <button id="expand-screen" aria-label="Bật hoặc tắt toàn màn hình">⛶</button>
 </header>
 <div class="console">
 <div class="wing left-wing">
 <div class="vitals"><span>Máu <b></b></span><span>Độ no <b></b></span><span>Nước <b></b></span></div>
 <div class="controls"><small>DI CHUYỂN</small><div class="pad"><i></i></div></div>
 </div>
 <div class="shaft">
 <div class="depth"><span></span><span></span></div>
 <canvas id="pit" width="432" height="384" aria-label="Mỏ 40 cột, chạm ô sát người để đào"></canvas>
 <div id="mine-msg" role="status"></div></div>
 <div class="wing right-wing">
 <div class="quick"></div>
 <div class="controls"><small>ĐÀO KHỐI</small><div class="dig-pad"></div></div>
 </div>
 </div></div>
 <dialog id="mine-prefs"><div class="dialog-header"><h2>Cài đặt</h2><button class="close" aria-label="Đóng cài đặt">×</button></div>
 <label>Độ sáng <output></output><input type="range" min="70" max="150" name="light"></label>
 <label>Kích thước nút <output></output><input type="range" min="75" max="110" name="size"></label>
 <div class="mine-options">
 <label>Tay đào<select name="hand"><option value="right">Bên phải</option><option value="left">Bên trái</option></select></label>
 <label>Phím di chuyển<select name="keys"><option value="arrows">Mũi tên · đào WASD</option><option value="wasd">WASD · đào mũi tên</option></select></label>
 <label>Giới hạn FPS<select name="fps"><option>24</option><option>30</option><option>45</option><option>60</option></select></label>
 <label>Đồ họa<select name="detail"><option value="full">Chi tiết</option><option value="low">Tiết kiệm</option></select></label>
 <label>Âm thanh<select name="audio"><option value="off">Tắt</option><option value="on">Bật</option></select></label>
 <label>Âm lượng <output></output><input type="range" name="volume" min="0" max="100"></label>
 </div><button id="change-room">Đổi máy chủ</button></dialog>
 <dialog id="mine-map"><div class="dialog-header"><h2>Bản đồ trại</h2><button class="close" aria-label="Đóng bản đồ">×</button></div>
 <p id="map-info"></p><div id="map-route"></div><p>Chọn một quầy để xem chỉ đường trong mỏ.</p><div id="map-list"></div></dialog>
 <dialog id="camp"><div class="dialog-header"><h2>Trại thợ mỏ</h2><button id="camp-close" class="close" aria-label="Đóng trại">×</button></div>
 <div class="mine-side"><div class="booth"><div id="npc-menu"></div><div id="equipment"></div><button id="mine-sound" aria-pressed="false">Âm thanh · Tắt</button><div id="trade-alert" hidden></div></div>
 <div class="booth"><h2>Trò chuyện chung</h2><div id="chats"></div>
 <p id="chat-status" role="status"></p><form id="chat-form"><input required maxlength="100" aria-label="Tin nhắn" placeholder="Tối đa 100 ký tự"><button>Gửi</button></form></div>
 <details class="booth"><summary>Cách chơi &amp; sinh tồn</summary>
 <p>Kéo nút tròn hoặc dùng phím mũi tên để đi. Nhấn bốn nút đào, W A S D hoặc chạm ô viền vàng để phá khối. Ánh sáng yếu dần theo độ sâu và khi rẽ ngang. Mỗi người nhận một lần 20 đuốc. Đuốc đã đặt không thu hồi được. Ánh sáng dừng ở vách đá. Chạm quái hoặc nhấn Đánh (phím cách) khi đứng sát. Nhấn Về shop để về trại an toàn. Chạm NPC để mua hoặc bán.</p>
 <p>Người phá khối cuối cùng trong 6.500 khối nhận 20 xu. Mỗi 20 phút, cả phòng trở về mặt đất. Đuốc đã đặt biến mất, balo được giữ lại. Tầng 170 không thể đào. Hang trống không tính. Quặng quý nằm sâu hơn. Đá bán theo nhóm 3, phần lẻ vẫn nằm trong balo.</p>
 <p>Đào và đánh làm đói. Đi lại, đào và đánh tiêu hao nước. Hết no mất 50 máu/giây, hết nước mất 100. Hết máu hồi sinh ở trại, giữ balo. Đặt đuốc từ balo khi ở dưới mỏ.</p>
 <p>Nhện phóng độc trong 6 ô. Tránh vòng đỏ khi quái bom đếm ngược. Zombie chạy nhanh hơn bạn 30%. Bộ xương bắn trong 4 ô và làm chậm.</p></details></div></dialog>
 <dialog id="booth-dialog"><div class="dialog-header"><h2></h2><button class="close" aria-label="Đóng">×</button></div><div id="booth-body"></div><p id="mine-error" role="alert"></p></dialog>`;
  const $ = (sel) => root.querySelector(sel),
    panel = $('#booth-dialog'),
    body = $('#booth-body'),
    loading = $('#mine-loading'),
    grid = $('.mine-grid'),
    err = $('#mine-error'),
    canvas = $('#pit'),
    ctx = canvas.getContext('2d');
  let store = cloud ? mineStore(cloud) : null,
    game,
    p,
    shop = -1,
    busy = false,
    closed = false,
    offers = [],
    messages = [],
    stops = [],
    frame,
    top = -4,
    hold = null,
    last = performance.now(),
    lastSave = 0,
    notice = '',
    until = 0,
    lastAttack = -1000,
    lastPaint = 0;
  let profile,
    room = '',
    board,
    layers = [],
    members = {},
    peers = [],
    stopLobby,
    entering = false,
    left = 0,
    target = null,
    lastPosition = '',
    lastSent = 0;
  const roomStops = [];
  const time = () => (store ? store.now() : Date.now());
  // Short synthesized cues, opt-in only. The mine never downloads audio.
  let audio = null,
    previousJob = null,
    strike = -1,
    previousHp = 0;
  function tone(hz, end, seconds, type = 'sine', delay = 0) {
    if (!audio || !opts.volume || audio.state !== 'running') return;
    const osc = audio.createOscillator(),
      volume = audio.createGain(),
      now = audio.currentTime + delay;
    osc.type = type;
    osc.frequency.setValueAtTime(hz, now);
    osc.frequency.exponentialRampToValueAtTime(end, now + seconds);
    volume.gain.setValueAtTime(0.0001, now);
    volume.gain.exponentialRampToValueAtTime((0.075 * opts.volume) / 100, now + 0.005);
    volume.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
    osc.connect(volume).connect(audio.destination);
    osc.start(now);
    osc.stop(now + seconds);
  }
  const sound = $('#mine-sound');
  sound.onclick = async () => {
    if (audio) {
      audio.close();
      audio = null;
    } else
      try {
        audio = new AudioContext();
        await audio.resume();
        tone(440, 660, 0.12);
        tone(660, 880, 0.16, 'sine', 0.1);
      } catch {
        audio = null;
        sound.textContent = 'Thiết bị chưa hỗ trợ âm thanh';
        return;
      }
    opts.audio = audio ? 'on' : 'off';
    preferences();
    sound.textContent = 'Âm thanh · ' + (audio ? 'Bật' : 'Tắt');
    sound.setAttribute('aria-pressed', String(!!audio));
  };
  const key = () => 'xv.mine.v1.' + (store ? cloud.uid : 'trial');
  const read = () => {
    try {
      return JSON.parse(localStorage.getItem(key()));
    } catch {
      return null;
    }
  };
  let maps = read()?.maps || {};
  const save = (w) => {
    if (!closed)
      try {
        if (!store && room) maps[room] = { round: p.round, dug: p.dug, torches: p.torches };
        localStorage.setItem(key(), JSON.stringify(store ? { w } : { w, p, maps }));
      } catch {
        notify('Không lưu được trên thiết bị này.');
      }
  };
  const notify = (text) => {
    notice = text;
    until = Date.now() + 3300;
  };
  function report(e) {
    if (closed) return;
    if (panel.open) err.textContent = failure(e);
    else if ($('#camp').open) $('#chat-status').textContent = failure(e);
    else notify(failure(e));
  }
  async function run(fn) {
    if (busy) return;
    busy = true;
    err.textContent = '';
    try {
      await fn();
    } catch (e) {
      if (!closed) report(e);
    } finally {
      busy = false;
    }
  }
  function preview(reason) {
    if (store) {
      stopLobby?.();
      stops.splice(0).forEach((stop) => stop());
    }

    store = null;
    maps = read()?.maps || {};
    $('#mode').replaceChildren(el('span', reason + ' Chơi thử trên máy · xu thử không rút được. '));
    if (!signed && !cloud) $('#mode').append(button('Đăng nhập Google', login));
    setPlayer(read()?.p);
  }
  function setPlayer(next) {
    if (closed) return;
    if (!next) {
      loading.replaceChildren();
      loading.className = 'booth miner-name';
      const form = el('form'),
        input = el('input');
      input.placeholder = 'Ví dụ: Mây Trắng';
      input.maxLength = 15;
      input.required = true;
      input.setAttribute('aria-label', 'Tên thợ mỏ');
      const message = el('p');
      form.append(
        el('h2', 'Đặt tên thợ mỏ'),
        el(
          'p',
          'Tối đa 15 ký tự, chỉ dùng chữ và khoảng trắng. Tên này sẽ hiển thị trong mỏ và khi trò chuyện.',
        ),
        input,
        el('button', 'Bắt đầu đào'),
        message,
      );
      form.onsubmit = async (e) => {
        e.preventDefault();
        const name = input.value.trim().normalize('NFC');
        if (!validName(name)) {
          message.textContent = 'Hãy dùng tên lịch sự, không có số hoặc ký tự đặc biệt.';
          return;
        }
        try {
          if (store) await store.join(name);
          else setPlayer(start(name, Math.floor(Math.random() * 10000), Date.now()));
        } catch (e) {
          message.textContent = failure(e);
          if (store && e.code === 'permission-denied') {
            message.textContent = 'Chưa tạo được tài khoản mỏ. Chủ trang cần đăng Firestore Rules V9. ';
            message.append(button('Chơi thử ngoại tuyến', () => preview('Chưa kết nối mỏ chung.')));
          }
        }
      };
      loading.append(form);
      return;
    }
    if (!store) {
      p = { ...next, starter: next.starter ?? 20 };
      if (!game && !read()?.p) save(null);
    } else {
      profile = next;
      if (game && next.session !== store.session)
        return disconnect('Tài khoản đã vào mỏ trên thiết bị khác.');
      p = game ? { ...profile, ...board } : profile;
    }
    if (game) {
      game.update(p);
      if (panel.open && shop !== 4 && shop !== 6) show(shop);
      return;
    }
    if (!loading.querySelector('.room-list')) lobby();
  }
  function lobby() {
    loading.className = 'room-lobby';
    loading.hidden = false;
    loading.innerHTML =
      '<div class="room-title"><div><small>THẾ GIỚI MỞ · 40 × 170</small><h2>Chọn máy chủ</h2></div><b>↻ 20 phút</b></div><p></p><section class="room-list"></section><div role="status"></div>';
    loading.querySelector('p').textContent = store
      ? 'Tối đa 20 thợ mỏ mỗi phòng. Mỏ làm mới vào phút 00, 20 và 40.'
      : 'Chơi thử một mình · 30 bản đồ riêng trên máy này. Đăng nhập để gặp người khác.';
    const msg = loading.querySelector('[role=status]');
    const buttons = Array.from({ length: 30 }, (_, index) => {
      const id = String(index + 1);
      const btn = button('', async () => {
        if (entering) return;
        entering = true;
        msg.textContent = 'Đang vào máy chủ ' + id + '…';
        try {
          const round = store ? await store.enter(id) : epoch(Date.now());
          if (closed) {
            await store?.leave();
            return;
          }
          stopLobby?.();
          room = id;
          const saved = read();
          const old = store ? null : saved?.p;
          board = terrain(
            room,
            round,
            old?.room === room ? [old] : [saved?.maps?.[room]].filter(Boolean),
          );
          p = { ...(store ? profile : p), ...board };
          play(saved?.w);
        } catch (e) {
          msg.textContent =
            e.code === 'permission-denied' ? 'Cần đăng Firestore Rules V9 để vào mỏ chung.' : failure(e);
        } finally {
          entering = false;
        }
      });
      btn.disabled = !!store;
      btn.append(
        el('strong', 'Mỏ ' + id.padStart(2, '0')),
        el('small', store ? 'Đang tải' : 'Chơi thử'),
      );
      loading.querySelector('.room-list').append(btn);
      return btn;
    });
    if (store) {
      let all = {};
      const paint = () =>
        buttons.forEach((b, i) => {
          const active = store.active(all[i + 1] || {});
          b.disabled = active.length >= 20 && !active.includes(cloud.uid);
          b.lastChild.textContent = b.disabled ? 'Đã đầy' : active.length + '/20';
        });
      let timer;
      const stop = store.directory(
        (data) => {
          all = data;
          paint();
          timer ??= setInterval(paint, 5000);
        },
        (e) => {
          msg.textContent =
            e.code === 'permission-denied'
              ? 'Chưa thể vào máy chủ. Cần đăng Firestore Rules V9 trên Firebase.'
              : failure(e);
          msg.append(
            button('Chơi thử ngoại tuyến', () => {
              stopLobby?.();
              loading.replaceChildren();
              preview('Chưa kết nối mỏ chung.');
            }),
          );
        },
      );
      stopLobby = () => {
        stop();
        clearInterval(timer);
      };
    }
  }
  function disconnect(reason) {
    if (closed || !game) return;
    exitRoom();
    loading.querySelector('[role=status]').textContent = reason;
  }
  function exitRoom() {
    pause();
    cancelAnimationFrame(frame);
    roomStops.splice(0).forEach((stop) => stop());
    for (const d of root.querySelectorAll('dialog[open]')) d.close();
    document.body.classList.remove('in-pit');
    root.classList.remove('playing');
    grid.hidden = true;
    root.insertBefore($('#mode'), loading);
    game = null;
    room = '';
    peers = [];
    target = null;
    lastPosition = '';
    store?.leave().catch(() => {});
    lobby();
  }
  function sync(round) {
    board = terrain(room, round, layers);
    p = { ...profile, ...board };
    game.update(p);
  }
  function play(saved) {
    layers = [];
    members = {};
    previousHp = 0;
    loading.hidden = true;
    grid.hidden = false;
    document.body.classList.add('in-pit');
    root.classList.add('playing');
    if (!store && $('#mode button'))
      $('#mode button').onclick = () => {
        menu.close();
        login();
      };
    $('.mine-side').prepend($('#mode'));
    $('#camp-open').title = 'Shop, chat, trao đổi và hướng dẫn';
    game = world(p, saved, save, notify, change);
    until = 0;
    if (!audio && opts.audio === 'on') sound.click();
    last = performance.now();
    save(game.view.w);
    if (store) {
      roomStops.push(
        store.listen(
          (data) => {
            if (!game || closed) return;
            members = data.members;
            const previous = peers;
            const locations = new Map();
            for (const a of data.peers) {
              const key = a.round + '-' + a.x + '-' + a.y;
              if (locations.has(key)) locations.get(key).count++;
              else locations.set(key, { ...a, count: 1 });
            }
            peers = [...locations.values()].map((a) => {
              const old = previous.find((b) => b.id === a.id);
              if (
                old &&
                old.round === a.round &&
                old.x === a.x &&
                old.y === a.y &&
                old.count === a.count
              )
                return old;
              return {
                ...a,
                dx: old ? a.x - old.x : 0,
                dy: old ? a.y - old.y : 0,
                moved: performance.now(),
              };
            });
            if (layers !== data.layers) {
              layers = data.layers;
              sync(epoch(store.now()));
            }
          },
          (e) => disconnect('Mất kết nối phòng. ' + failure(e)),
        ),
        store.messages((ms) => {
          messages = ms;
          chat();
        }, report),
        store.offers((ts) => {
          offers = ts;
          renderDeals();
        }, report),
      );
    } else {
      $('#chats').textContent = 'Cần đăng nhập và kết nối Firestore để trò chuyện.';
      $('#chat-form').hidden = true;
    }
    frame = requestAnimationFrame(loop);
  }
  async function change(op, k) {
    if (store) {
      await store.act(p, op, k);
      if (op === 'bank') await refresh();
    } else {
      setPlayer(apply(p, op, k, Date.now()));
      save(game.view.w);
    }
    if (op === 'dig') tone(330, 620, 0.12);
    if (op === 'sell' || op === 'buy') {
      tone(600, 840, 0.14);
      tone(920, 1100, 0.12, 'sine', 0.1);
    }
  }
  function action(op, k) {
    run(async () => {
      if (op === 'use' && k === 6) {
        panel.close();
        return game.place();
      }
      await change(op, k);
      if (op === 'use') {
        game.consume(k);
        panel.close();
      } else err.textContent = 'Đã cập nhật.';
    });
  }
  function chat() {
    const c = $('#chats');
    c.replaceChildren();
    for (const m of messages) {
      const r = el('p');
      r.append(el('b', m.name + ' '), document.createTextNode(m.text));
      c.append(r);
    }
    if (!messages.length) c.append(el('p', 'Hãy mở đầu cuộc trò chuyện!'));
    c.scrollTop = c.scrollHeight;
  }
  $('#chat-form').onsubmit = (e) => {
    e.preventDefault();
    const input = $('#chat-form input'),
      text = input.value.trim().normalize('NFC');
    if (!validChat(text)) return report(Error('Chỉ gửi chữ, số và dấu câu đơn giản. Không gửi link.'));
    run(async () => {
      await store.send(p.name, text);
      $('#chat-status').textContent = '';
      input.value = '';
    });
  };
  const pending = new Set();
  function respond(id, status) {
    if (pending.has(id) && status !== 'cancel') return;
    pending.add(id);
    store
      .respond(id, status)
      .catch((e) => {
        if (offers.some((t) => t.id === id)) report(e);
      })
      .finally(() => {
        if (status !== 'done') pending.delete(id);
      });
  }
  function renderDeals() {
    if (closed) return;
    $('#camp-open').textContent = offers.length ? '☰ Trại (' + offers.length + ')' : 'Trại & chat';
    $('#npc-menu').lastChild.textContent = 'Đổi đồ' + (offers.length ? ' (' + offers.length + ')' : '');
    const alert = $('#trade-alert');
    alert.replaceChildren();
    alert.hidden = !offers.length;
    for (const t of offers) {
      if (t.status === 'waiting') {
        const timer = el('span');
        timer.id = 'quick-' + t.id;
        alert.append(
          timer,
          button('Hủy đổi với ' + (t.a === cloud.uid ? t.to : t.from), () => respond(t.id, 'cancel')),
        );
      }
    }
    alert.append(button('Trao đổi (' + offers.length + ')', () => show(4)));
    const list = $('#deals');
    if (!list) return;
    list.replaceChildren();
    for (const t of offers) {
      const r = el('article');
      r.append(
        el('b', t.from + ' → ' + t.to),
        el('p', names[t.give] + ' lấy ' + (t.want === '-' ? fmt(t.amount) + ' xu' : names[t.want])),
      );
      if (t.status === 'open' && t.b === cloud.uid)
        r.append(button('Đồng ý', () => respond(t.id, 'waiting')));
      if (t.status === 'waiting') {
        const timer = el('span');
        timer.id = 'deal-' + t.id;
        r.append(timer);
      }
      r.append(button('Hủy', () => respond(t.id, 'cancel')));
      list.append(r);
    }
  }
  function timers() {
    for (const t of offers)
      if (t.status === 'waiting') {
        const left = Math.ceil((t.at.toMillis() + 10000 - Date.now()) / 1000),
          timer = $('#deal-' + t.id);
        const quick = $('#quick-' + t.id);
        if (t === offers.find((a) => a.status === 'waiting'))
          $('#camp-open').textContent = left > 0 ? 'Đổi đồ · ' + left + 's' : 'Trao đổi';
        if (quick) quick.textContent = left > 0 ? left + ' giây ' : 'Đang chờ hoàn tất ';
        if (left <= 0 && !pending.has(t.id)) respond(t.id, 'done');
        if (timer) {
          if (left > 0) timer.textContent = left + ' giây · ';
          else if (!timer.querySelector('button'))
            timer.replaceChildren(
              button('Thử hoàn tất', () => {
                pending.delete(t.id);
                respond(t.id, 'done');
              }),
            );
        }
      }
  }
  function trade() {
    if (!store) {
      body.append(el('p', 'Đăng nhập Google và kết nối Firestore để trao đổi với người chơi khác.'));
      return;
    }
    body.append(
      el(
        'p',
        'Chọn món chưa mặc. Bên có giá trị thấp hơn phải đạt ít nhất 50% bên kia. Sau khi đồng ý, cả hai có 10 giây để hủy. Giao dịch chỉ hoàn tất khi đủ đồ, xu và ô trống.',
      ),
    );
    const list = el('div');
    list.id = 'deals';
    body.append(list);
    renderDeals();
    const user = el('input'),
      give = el('select'),
      want = el('select'),
      amount = el('input');
    user.placeholder = 'Tên thợ mỏ nhận đề nghị';
    user.maxLength = 15;
    want.add(new Option('Xu trong mỏ', '-'));
    names.forEach((n, k) => {
      if (k >= 11) {
        const text = n + ' · ' + fmt(prices[k]) + ' xu';
        want.add(new Option(text, k));
        if (p.bag[k] && !p.gear.includes(String(k))) give.add(new Option(text, k));
      }
    });
    amount.type = 'number';
    amount.placeholder = 'Số xu muốn nhận';
    amount.min = 1;
    want.onchange = () => (amount.hidden = want.value !== '-');
    body.append(
      user,
      el('label', 'Bạn đưa'),
      give,
      el('label', 'Bạn nhận'),
      want,
      amount,
      button('Gửi đề nghị', () =>
        run(async () => {
          if (!give.value || give.value === want.value)
            throw Error('Chọn hai món khác nhau. Hãy tháo món cần đưa.');
          await store.offer(p, user.value, give.value, want.value, Number(amount.value));
          err.textContent = 'Đã gửi.';
        }),
      ),
    );
  }
  function row(k, name, info, buttonText, fn) {
    const r = el('div'),
      desc = el('div');
    r.className = 'mine-row';
    desc.append(el('b', name), el('p', info));
    r.append(icon(k), desc);
    if (buttonText) r.append(button(buttonText, fn));
    body.append(r);
  }
  const perks = [
    'Sáng trong 4 ô',
    '+8 độ no',
    '+6 độ no',
    '+10 nước',
    '+6 nước, +20% tốc độ trong 60 giây',
  ];
  function bonus(k) {
    const n = tier(k);
    return '+' + [0, 1, 1.5, 4][n] + '% tốc độ · đủ bộ +' + [0, 7, 15, 30][n] + '% máu';
  }
  function show(i) {
    if (!game || game.view.pending) return;
    release();
    menu.close();
    if (shop !== i) panel.scrollTop = 0;
    shop = i;
    body.replaceChildren();
    err.textContent = '';
    $('#booth-dialog h2').textContent =
      ['Bán quặng', 'Tiệm cuốc', 'Trang phục', 'Tạp hóa', 'Trung gian', 'Balo'][i] +
      ' · ' +
      fmt(p.coins) +
      ' xu';
    if (i < 5 && game.view.w.y === -1) {
      const tabs = el('div');
      tabs.className = 'mine-tabs';
      shops.forEach((name, index) => {
        const tab = button(name, () => show(index));
        tab.setAttribute('aria-pressed', String(i === index));
        tabs.append(tab);
      });
      body.append(tabs);
    }
    if (i === 0) {
      if (store) {
        const amount = el('input');
        amount.type = 'number';
        amount.min = 1;
        amount.placeholder = 'Số xu cần chuyển';
        const transfer = (dir) => {
          if (Number.isSafeInteger(+amount.value) && +amount.value > 0)
            action('bank', dir * Number(amount.value));
          else err.textContent = 'Nhập số nguyên dương.';
        };
        body.append(
          el('p', 'Xu trong ví và xu mỏ là hai số dư riêng. Nhập số xu rồi chọn chiều chuyển.'),
          amount,
          button('Ví → Mỏ', () => transfer(1)),
          button('Mỏ → Ví', () => transfer(-1)),
        );
      }
      times.forEach((t, k) => {
        const count = p.bag[k] || 0,
          v = sale(k, count);
        row(
          k,
          names[k] + ' × ' + count,
          (k ? prices[k] + ' xu/khối' : '1 xu/3 khối') + ' · ' + t / 1000 + ' giây',
          v ? 'Bán +' + fmt(v) : '',
          () => action('sell', k),
        );
      });
    } else if (i === 1) {
      body.append(el('p', 'Mua cuốc mới sẽ thay thế vĩnh viễn cuốc cũ.'));
      picks.forEach((n, k) =>
        row(
          23 + k,
          n,
          ['Đá và đồng · miễn phí', 'Thêm sắt, vàng · nhanh hơn 0,2%', 'Mọi khối · tốc độ ×2'][k] +
            (p.pick === k ? ' · Đang dùng' : ''),
          k > p.pick ? fmt(cost[k]) + ' xu' : '',
          () => action('pick', k),
        ),
      );
    } else if (i === 2 || i === 3) {
      if (i === 2)
        body.append(
          el(
            'p',
            'Mặc đồ trong balo. Tốc độ cộng dồn tối đa 12%. Đủ 4 món cùng chất liệu mới tăng máu.',
          ),
        );
      for (let k = i === 2 ? 11 : 6; k < (i === 2 ? 23 : 11); k++)
        row(
          k,
          names[k],
          (k < 11 ? perks[k - 6] : bonus(k)) + ' · Có ' + (p.bag[k] || 0),
          k >= 11 && p.bag[k] ? '' : fmt(prices[k]) + ' xu',
          () => action('buy', k),
        );
    } else if (i === 4) trade();
    else {
      const used = Object.keys(p.bag).length;
      body.append(el('p', used + '/' + p.slots + ' ô · cùng loại xếp chung · tối đa 20 ô'));
      if (p.starter)
        row(6, 'Đuốc tặng × ' + p.starter, 'Không chiếm ô balo', 'Đặt', () => action('use', 6));
      if (p.slots < 20) body.append(button('Mở 1 ô · 5.000 xu', () => action('slot', 0)));
      const slots = el('div');
      slots.className = 'bag-slots';
      body.append(slots);
      for (let j = 0; j < p.slots; j++) {
        const k = Object.keys(p.bag)[j],
          slot = el('span');
        if (k) {
          slot.append(icon(+k), String(p.bag[k]));
          slot.title = names[k];
        }
        slots.append(slot);
      }
      for (const id of Object.keys(p.bag)) {
        const k = +id;
        row(
          k,
          names[k] + ' × ' + p.bag[k],
          k < 6 ? 'Bán tại trại' : k < 11 ? perks[k - 6] : bonus(k),
          k < 6 ? '' : k < 11 ? 'Dùng' : p.gear.includes(id) ? 'Tháo' : 'Mặc',
          () => action(k < 11 ? 'use' : 'wear', k),
        );
      }
    }
    if (!panel.open) panel.showModal();
  }
  $('#booth-dialog .close').onclick = () => panel.close();
  function booth(i) {
    if (game.view.w.y !== -1 && i !== 4) {
      menu.close();
      return notify('Nhấn Về shop để trở lại trại.');
    }
    show(i);
  }
  function back() {
    if (!game.view.pending) {
      game.reset();
      save(game.view.w);
      show(0);
    }
  }
  shops.forEach((n, i) => $('#npc-menu').append(button(n, () => booth(i))));
  $('.quick').append(
    button('Về shop', back),
    button('Balo', () => show(5)),
    button('Đặt đuốc', () => game.place()),
    button('Đánh', () => game.attack()),
  );
  const menu = $('#camp'),
    pad = $('.pad'),
    digpad = $('.dig-pad');
  const settings = $('#mine-prefs');
  const opts = {
    light: 100,
    size: 100,
    hand: 'right',
    fps: 60,
    detail: 'full',
    volume: 65,
    audio: 'off',
    keys: 'arrows',
  };
  try {
    Object.assign(opts, JSON.parse(localStorage.getItem('xv.prefs')));
  } catch {}
  function preferences() {
    grid.classList.toggle('southpaw', opts.hand === 'left');
    grid.style.setProperty('--pad-scale', opts.size / 100);
    canvas.style.filter = 'brightness(' + opts.light + '%)';
    for (const input of settings.querySelectorAll('[name]')) {
      input.value = opts[input.name];
      if (input.type === 'range') input.previousElementSibling.textContent = input.value + '%';
    }
    try {
      localStorage.setItem('xv.prefs', JSON.stringify(opts));
    } catch {}
  }
  preferences();
  settings.oninput = (e) => {
    const el = e.target;
    if (!el.name) return;
    opts[el.name] = el.type === 'range' || el.name === 'fps' ? Number(el.value) : el.value;
    preferences();
    if (el.name === 'audio' && !!audio !== (opts.audio === 'on')) sound.click();
    if (el.name === 'volume') tone(530, 720, 0.1);
  };
  $('#preferences').onclick = () => {
    release();
    settings.showModal();
  };
  $('#mine-prefs .close').onclick = () => settings.close();
  $('#change-room').onclick = () => {
    if (!game.view.pending && !busy) exitRoom();
  };
  const map = $('#mine-map');
  $('#mine-map .close').onclick = () => map.close();
  function guide(w, i) {
    const d = npcs[i] - w.x;
    if (w.y >= 0) return '↑ Lên ' + (w.y + 1) + ' tầng';
    return d === 0 ? 'Đã tới quầy' : (d < 0 ? '← Trái ' : 'Phải → ') + Math.abs(d) + ' ô';
  }
  $('#map-open').onclick = () => {
    release();
    const w = game.view.w;
    $('#map-info').textContent =
      'Bạn ở ô ' +
      (w.x + 1) +
      (w.y < 0 ? ' trên mặt đất' : ' · tầng ' + (w.y + 1) + ' · nhấn Về shop để lên nhanh');
    const route = $('#map-route'),
      list = $('#map-list');
    route.replaceChildren();
    list.replaceChildren();
    function marker(x, text, player) {
      const tag = el('b', text);
      tag.style.left = (x + 0.5) * 2.5 + '%';
      if (player) tag.className = 'you';
      route.append(tag);
    }
    marker(w.x, '▼', true);
    npcs.forEach((x, i) => {
      marker(x, String(i + 1));
      const btn = button('', () => {
        target = i;
        until = 0;
        map.close();
        if (w.x === x && w.y < 0) booth(i);
      });
      btn.append(
        icon([3, 24, 19, 8, 4][i]),
        el('span', i + 1 + ' · ' + shops[i] + '  (ô ' + (x + 1) + ')'),
        el('b', guide(w, i)),
      );
      list.append(btn);
    });
    list.append(
      button('Tắt chỉ đường', () => {
        target = null;
        map.close();
      }),
    );
    map.showModal();
  };
  const directions = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  const keys = Object.keys(directions);
  const turned = () => getComputedStyle(grid).getPropertyValue('--turned').trim() === '1';
  function relative(event, target) {
    const r = target.getBoundingClientRect(),
      x = (event.clientX - r.left) / r.width,
      y = (event.clientY - r.top) / r.height;
    return turned() ? [y, 1 - x] : [x, y];
  }
  function drill(key) {
    if (!game || panel.open || menu.open) return;
    const [dx, dy] = directions[key],
      { w } = game.view;
    game.dig(w.x + dx, w.y + dy);
  }
  function steer(key) {
    pad.dataset.dir = key || '';
    hold = key;
    if (key) {
      const { w } = game.view;
      if (target !== null && w.y === -1 && w.x === npcs[target]) target = null;
      game.move(...directions[key]);
    }
  }
  keys.forEach((key, i) => {
    const label = ['trái', 'phải', 'lên', 'xuống'][i];
    for (const isDig of [false, true]) {
      const b = button(['←', '→', '↑', '↓'][i], (e) => {
        if (isDig) drill(key);
        else if (!e.detail) game.move(...directions[key]);
      });
      b.className = key;
      b.setAttribute('aria-label', (isDig ? 'Đào ' : 'Đi ') + label);
      (isDig ? digpad : pad).append(b);
    }
  });
  let pointer = null;
  function drag(e) {
    if (pointer !== e.pointerId) return;
    const [u, v] = relative(e, pad),
      x = u - 0.5,
      y = v - 0.5;
    const key =
      Math.hypot(x, y) < 0.1
        ? null
        : Math.abs(x) > Math.abs(y)
          ? x < 0
            ? keys[0]
            : keys[1]
          : y < 0
            ? keys[2]
            : keys[3];
    if (hold !== key) steer(key);
  }
  pad.onpointerdown = (e) => {
    if (pointer !== null) return;
    e.preventDefault();
    pointer = e.pointerId;
    pad.setPointerCapture(pointer);
    drag(e);
  };
  pad.onpointermove = drag;
  pad.onlostpointercapture = release;
  pad.onpointercancel = release;
  function keydown(e) {
    if (
      !game ||
      panel.open ||
      map.open ||
      settings.open ||
      menu.open ||
      e.target.closest('dialog') ||
      /INPUT|SELECT/.test(e.target.tagName)
    )
      return;
    const key = { a: keys[0], d: keys[1], w: keys[2], s: keys[3] }[e.key.toLowerCase()];
    if (key || e.key in directions) {
      e.preventDefault();
      if (!e.repeat) {
        const movement = opts.keys === 'wasd' ? key : !key;
        if (movement) steer(key || e.key);
        else drill(key || e.key);
      }
    }
    if (e.key === ' ' && e.target.tagName !== 'BUTTON') {
      e.preventDefault();
      game.attack();
    }
  }
  function release() {
    pointer = null;
    hold = null;
    pad.dataset.dir = '';
  }
  canvas.onclick = (e) => {
    const [u, v] = relative(e, canvas);
    const x = Math.floor(left + 9 * u),
      y = Math.floor(top + 8 * v),
      { w } = game.view;
    if (y < 0 && y >= -2 && w.y < 0) {
      const shop = npcs.findIndex((n) => Math.abs(9 * u + left - n - 0.5) < 0.95);
      if (shop >= 0) {
        target = null;
        return booth(shop);
      }
    }
    if (w.mobs.some((m) => m.x === x && m.y === y && m.hp > 0)) return game.attack();
    game.dig(x, y);
  };
  function openCamp() {
    release();
    menu.showModal();
  }
  $('#camp-open').onclick = openCamp;
  $('#camp-close').onclick = () => menu.close();
  $('#gift-open').onclick = () => {
    release();
    shop = 6;
    $('#booth-dialog h2').textContent = 'Nhập giftcode';
    body.replaceChildren();
    err.textContent = '';
    if (!store) {
      body.append(
        el('p', 'Cần đăng nhập Google và kết nối Firestore để nhận mã. Xu thử không chuyển vào ví.'),
      );
      if (!signed && !cloud)
        body.append(
          button('Đăng nhập Google', () => {
            panel.close();
            login();
          }),
        );
    } else {
      const form = el('form'),
        input = el('input'),
        submit = el('button', 'Nhận xu mỏ');
      input.required = true;
      input.maxLength = 24;
      input.placeholder = 'Nhập mã do admin phát';
      input.setAttribute('aria-label', 'Giftcode');
      input.autocomplete = 'off';
      input.autocapitalize = 'characters';
      form.append(el('p', 'Mỗi tài khoản nhận một lần cho mỗi mã.'), input, submit);
      form.onsubmit = (e) => {
        e.preventDefault();
        run(async () => {
          submit.disabled = true;
          try {
            const reward = await store.redeem(input.value);
            form.replaceChildren(el('h3', 'Đã nhận +' + fmt(reward) + ' xu mỏ!'));
          } finally {
            submit.disabled = false;
          }
        });
      };
      body.append(form);
    }
    panel.showModal();
  };
  $('#expand-screen').onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else {
        await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
        await screen.orientation?.lock?.('landscape');
      }
    } catch {
      notify('Trình duyệt giới hạn toàn màn hình. Hãy xoay ngang máy.');
    }
  };
  const vitals = [...root.querySelectorAll('.vitals span')];
  function loop(now) {
    if (closed || !game) return;
    frame = requestAnimationFrame(loop);
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (document.hidden) return;
    const stamp = time(),
      round = epoch(stamp);
    if (round !== p.round) {
      release();
      if (store) sync(round);
      else setPlayer({ ...p, ...terrain(room, round) });
      target = null;
      map.close();
      tone(390, 780, 0.24);
      save(game.view.w);
    }
    if (
      !map.open &&
      !settings.open &&
      !panel.open &&
      !menu.open &&
      !document.querySelector('#auth-dialog[open]')
    ) {
      if (hold && !game.view.job) {
        const { w } = game.view;
        if (target !== null && w.y === -1 && w.x === npcs[target]) release();
        else game.move(...directions[hold]);
      }
      game.tick(dt);
    }
    const step = 1000 / opts.fps;
    if (now - lastPaint + 0.1 < step) return;
    lastPaint = now - (Math.max(0, now - lastPaint) % step);
    const { w, job, pending } = game.view;
    if (settings.open) $('#change-room').disabled = pending || busy;
    const f = (w.travel || 0) / 0.21;
    left = Math.round(48 * Math.max(0, Math.min(31, w.x - 4 - f * (w.dx || 0)))) / 48;
    top = Math.round(48 * Math.max(-4, Math.min(162, w.y - 3 - f * (w.dy || 0)))) / 48;
    if (store && now - lastSent > 650) {
      const pos = [w.x, w.y, w.face, w.round].join();
      if (lastPosition !== pos || now - lastSent > 40000) {
        lastPosition = pos;
        lastSent = now;
        store.position(p, w).catch((e) => {
          if (room === p.room) report(e);
        });
      }
    }
    if (job && job !== previousJob) strike = -1;
    if (job && !pending) {
      const beat = Math.floor((job.progress * times[job.t]) / 350);
      if (beat !== strike) {
        tone(230, 61, 0.095, 'triangle');
        strike = beat;
      }
    }
    if (w.cd > 0.39 && lastPaint - lastAttack > 300) {
      lastAttack = lastPaint;
      tone(510, 80, 0.13, 'triangle');
    }
    if (w.hp < previousHp) tone(130, 44, 0.17, 'triangle');
    previousHp = w.hp;
    previousJob = job;
    draw(ctx, game.view, top, left, peers, opts.detail === 'full');
    if (now - lastSave > 2500) {
      save(w);
      lastSave = now;
    }
    timers();
    const set = (e, v) => {
      if (e.textContent !== v) e.textContent = v;
    };
    [w.hp, w.food, w.water].forEach((n, i) => {
      const max = i ? 100 : w.max,
        v = vitals[i];
      set(v.firstElementChild, Math.ceil(n) + '/' + max);
      v.style.setProperty('--fill', (n / max) * 100 + '%');
      v.classList.toggle('low', n / max <= 0.2);
    });
    const sec = Math.ceil((PERIOD - (stamp % PERIOD)) / 1000);
    set(
      $('#mine-clock'),
      '↻ ' + String(Math.floor(sec / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0'),
    );
    $('#mine-clock').classList.toggle('urgent', sec <= 30);
    set($('#room-no'), 'Mỏ ' + room + (store ? ' · ' + store.active(members).length + '/20' : ''));
    set($('#purse'), fmt(p.coins) + (store ? ' xu mỏ' : ' xu thử'));
    set($('.depth span'), (w.y < 0 ? 'Trại' : 'Tầng ' + (w.y + 1) + '/170') + ' · Ô ' + (w.x + 1));
    set(
      $('.depth span:last-child'),
      picks[p.pick] + ' · ' + Object.keys(p.bag).length + '/' + p.slots + ' ô',
    );
    const torchButton = $('.quick button:nth-child(3)');
    set(torchButton, 'Đặt đuốc ×' + stock(p));
    const m = w.mobs.find((m) => m.hp > 0 && Math.hypot(w.x - m.x, w.y - m.y) <= 2);
    set(
      $('#mine-msg'),
      pending
        ? 'Đang lưu…'
        : job
          ? names[job.t] + ' · ' + Math.floor(100 * job.progress) + '%'
          : Date.now() < until
            ? notice
            : target !== null
              ? shops[target] + ' · ' + guide(w, target)
              : w.poison > 0
                ? 'Trúng độc · chậm 60%'
                : w.slow > 0
                  ? 'Chậm 30%'
                  : m
                    ? monsters[m.type] + ' · ' + m.hp + ' máu'
                    : w.y < 0
                      ? 'Đào xuống để vào mỏ'
                      : game.view.lights[w.y * 40 + w.x] < 35
                        ? 'Đặt đuốc để nhìn rõ hơn'
                        : 'Chạm ô viền vàng để đào',
    );
    const st = stats(p);
    set(
      $('#equipment'),
      'Tốc độ ×' +
        st.speed.toFixed(3) +
        ' · Trang bị +' +
        st.bonus +
        '%' +
        (st.energy ? ' · Tăng lực ⚡' : ''),
    );
  }
  function pause() {
    release();
    if (game) save(game.view.w);
  }
  window.addEventListener('keydown', keydown);
  window.addEventListener('keyup', release);
  window.addEventListener('blur', pause);
  window.addEventListener('pagehide', pause);
  if (store)
    stops.push(
      store.player(setPlayer, (e) => {
        if (!game) preview('Chưa kết nối được mỏ trên Firestore.');
        else report(e);
      }),
    );
  else preview('');
  return () => {
    pause();
    document.body.classList.remove('in-pit');
    root.classList.remove('playing');
    audio?.close();
    audio = null;
    closed = true;
    cancelAnimationFrame(frame);
    stopLobby?.();
    roomStops.splice(0).forEach((stop) => stop());
    store?.leave().catch(() => {});
    stops.forEach((stop) => stop());
    window.removeEventListener('keydown', keydown);
    window.removeEventListener('keyup', release);
    window.removeEventListener('blur', pause);
    window.removeEventListener('pagehide', pause);
  };
}
