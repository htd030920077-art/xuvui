import {
  start,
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
} from './mine-core.js';
import { mineStore } from './mine-store.js?v=7';
import { world, monsters } from './mine-world.js?v=7';
import { draw, icon, shops, npcs } from './mine-art.js?v=7';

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
 <span class="mine-logo">MỎ KHOÁNG SẢN</span><b id="purse"></b>
 <button id="gift-open">Giftcode</button>
 <button id="camp-open">☰ Trại & chat</button>
 <button id="expand-screen" aria-label="Bật hoặc tắt toàn màn hình">⛶</button>
 </header>
 <div class="console">
 <div class="wing left-wing">
 <div class="vitals"><span>Máu <b></b></span><span>Độ no <b></b></span><span>Nước <b></b></span></div>
 <div class="controls"><small>DI CHUYỂN</small><div class="pad"><i></i></div></div>
 </div>
 <div class="shaft">
 <div class="depth"><span></span><span></span></div>
 <canvas id="pit" width="432" height="384" aria-label="Mỏ 9 cột, chạm ô sát người để đào"></canvas>
 <div id="mine-msg" role="status"></div></div>
 <div class="wing right-wing">
 <div class="quick"></div>
 <div class="controls"><small>ĐÀO KHỐI</small><div class="dig-pad"></div></div>
 </div>
 </div></div>
 <dialog id="camp"><div class="dialog-header"><h2>Trại thợ mỏ</h2><button id="camp-close" class="close" aria-label="Đóng trại">×</button></div>
 <div class="mine-side"><div class="booth"><div id="npc-menu"></div><div id="equipment"></div><button id="mine-sound" aria-pressed="false">Âm thanh · Tắt</button><div id="trade-alert" hidden></div></div>
 <div class="booth"><h2>Trò chuyện chung</h2><div id="chats"></div>
 <p id="chat-status" role="status"></p><form id="chat-form"><input required maxlength="100" aria-label="Tin nhắn" placeholder="Tối đa 100 ký tự"><button>Gửi</button></form></div>
 <details class="booth"><summary>Cách chơi &amp; sinh tồn</summary>
 <p>Kéo nút tròn hoặc dùng phím mũi tên để đi. Nhấn bốn nút đào, W A S D hoặc chạm ô viền vàng để phá khối. Bước xuống ô đầu tiên rồi đặt đuốc. Dời đuốc miễn phí khi đi sâu hơn. Ánh sáng dừng ở vách đá. Chạm quái hoặc nhấn Đánh (phím cách) khi đứng sát. Nhấn Về shop để về trại an toàn. Chạm NPC để mua hoặc bán.</p>
 <p>Đào hết 1.000 khối nhận 20 xu và tạo mỏ mới. Hang trống không tính. Quặng quý nằm sâu hơn. Đá bán theo nhóm 3, phần lẻ vẫn nằm trong balo.</p>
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
    lastPaint = 0;
  // Short synthesized cues, opt-in only. The mine never downloads audio.
  let audio = null,
    previousJob = null,
    strike = -1,
    previousHp = 0;
  function tone(hz, end, seconds, type = 'sine', delay = 0) {
    if (!audio || audio.state !== 'running') return;
    const osc = audio.createOscillator(),
      volume = audio.createGain(),
      now = audio.currentTime + delay;
    osc.type = type;
    osc.frequency.setValueAtTime(hz, now);
    osc.frequency.exponentialRampToValueAtTime(end, now + seconds);
    volume.gain.setValueAtTime(0.0001, now);
    volume.gain.exponentialRampToValueAtTime(0.055, now + 0.005);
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
  const save = (w) => {
    if (!closed)
      try {
        localStorage.setItem(key(), JSON.stringify({ w, p: store ? null : p }));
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
    store = null;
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
        }
      };
      loading.append(form);
      return;
    }
    p = next;
    if (game) {
      game.update(next);
      if (panel.open && shop !== 4 && shop !== 6) show(shop);
      return;
    }
    loading.hidden = true;
    grid.hidden = false;
    document.body.classList.add('in-pit');
    root.classList.add('playing');
    if (!store)
      $('#mode')
        .querySelector('button')
        ?.addEventListener('click', () => menu.close());
    $('.mine-side').prepend($('#mode'));
    $('#camp-open').title = 'Shop, chat, trao đổi và hướng dẫn';
    game = world(p, read()?.w, save, notify, change);
    save(game.view.w);
    if (store) {
      stops.push(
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
      if (
        op === 'use' &&
        k === 6 &&
        (game.view.w.y < 0 ||
          game.view.w.torches.some((a) => a.x === game.view.w.x && a.y === game.view.w.y))
      )
        throw Error('Chọn vị trí trống trong lòng mỏ để đặt đuốc.');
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
    $('#camp-open').textContent = offers.length ? '☰ Trại (' + offers.length + ')' : '☰ Trại & chat';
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
    button('Đặt đuốc', () => game.portable()),
    button('Đánh', () => game.attack()),
  );
  const menu = $('#camp'),
    pad = $('.pad'),
    digpad = $('.dig-pad');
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
    if (key) game.move(...directions[key]);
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
      menu.open ||
      e.target.closest('dialog') ||
      /INPUT|SELECT/.test(e.target.tagName)
    )
      return;
    const key = { a: keys[0], d: keys[1], w: keys[2], s: keys[3] }[e.key.toLowerCase()];
    if (key && !e.repeat) drill(key);
    if (e.key in directions) {
      e.preventDefault();
      if (!e.repeat) steer(e.key);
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
    const x = Math.floor(9 * u),
      y = top + Math.floor(8 * v),
      { w, lights } = game.view;
    if (y < 0 && w.y < 0 && npcs.includes(x)) return booth(npcs.indexOf(x));
    if (lights[y * 9 + x] && w.mobs.some((m) => m.x === x && m.y === y && m.hp > 0))
      return game.attack();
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
    if (closed) return;
    frame = requestAnimationFrame(loop);
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (document.hidden) return;
    if (!panel.open && !menu.open && !document.querySelector('#auth-dialog[open]')) {
      if (hold && !game.view.job) game.move(...directions[hold]);
      game.tick(dt);
    }
    if (now - lastPaint < 32) return;
    lastPaint = now;
    const { w, job, pending } = game.view;
    top = Math.max(-4, Math.min(112, w.y - 3));
    if (job && job !== previousJob) strike = -1;
    if (job && !pending) {
      const beat = Math.floor((job.progress * times[job.t]) / 350);
      if (beat !== strike) {
        tone(230, 61, 0.095, 'triangle');
        strike = beat;
      }
    }
    if (w.hp < previousHp) tone(130, 44, 0.17, 'triangle');
    previousHp = w.hp;
    previousJob = job;
    draw(ctx, game.view, top);
    if (now - lastSave > 1000) {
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
    set($('#purse'), fmt(p.coins) + (store ? ' xu mỏ' : ' xu thử'));
    set(
      $('.depth span'),
      (w.y < 0 ? 'Trại' : 'Tầng ' + (w.y + 1) + '/120') + ' · ' + Object.keys(p.dug).length + '/1.000',
    );
    set(
      $('.depth span:last-child'),
      picks[p.pick] + ' · ' + Object.keys(p.bag).length + '/' + p.slots + ' ô',
    );
    const torchButton = $('.quick button:nth-child(3)');
    set(torchButton, w.torches.some((a) => a.portable) ? 'Dời đuốc' : 'Đặt đuốc');
    const m = w.mobs.find(
      (m) => game.view.lights[9 * m.y + m.x] && m.hp > 0 && Math.hypot(w.x - m.x, w.y - m.y) <= 2,
    );
    set(
      $('#mine-msg'),
      pending
        ? 'Đang lưu…'
        : job
          ? names[job.t] + ' · ' + Math.floor(100 * job.progress) + '%'
          : Date.now() < until
            ? notice
            : w.poison > 0
              ? 'Trúng độc · chậm 60%'
              : w.slow > 0
                ? 'Chậm 30%'
                : m
                  ? monsters[m.type] + ' · ' + m.hp + ' máu'
                  : w.y < 0
                    ? 'Đào xuống để vào mỏ'
                    : !game.view.lights[w.y * 9 + w.x + 9] && w.y < 119
                      ? 'Dời đuốc để nhìn rõ hơn'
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
    stops.forEach((stop) => stop());
    window.removeEventListener('keydown', keydown);
    window.removeEventListener('keyup', release);
    window.removeEventListener('blur', pause);
    window.removeEventListener('pagehide', pause);
  };
}
