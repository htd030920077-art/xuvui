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
import { mineStore } from './mine-store.js';
import { world, monsters } from './mine-world.js';
import { draw, icon, shops, npcs } from './mine-art.js';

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
  root.innerHTML = `<div class="mine-title"><a href="#home">‹ Mini game</a><h1>Mỏ khoáng sản</h1><b id="purse"></b></div>
 <div id="mode"></div><div id="mine-loading">Đang mở đường vào mỏ…</div>
 <div class="mine-grid" hidden>
 <div class="console">
 <div class="vitals"><span>♥ <b></b></span><span>Độ no <b></b></span><span>Nước <b></b></span></div>
 <canvas id="pit" width="432" height="480" aria-label="Mỏ 9 cột, chạm ô sát người để đào"></canvas>
 <div class="depth"><span></span><span></span></div>
 <div id="trade-alert" hidden></div><div id="mine-msg" role="status"></div>
 <div class="pad"></div>
 <div class="quick"></div></div>
 <div class="mine-side"><div class="booth"><h2>Trại thợ mỏ</h2><div id="npc-menu"></div><div id="equipment"></div></div>
 <div class="booth"><h2>Trò chuyện chung</h2><div id="chats"></div>
 <form id="chat-form"><input required maxlength="100" aria-label="Tin nhắn" placeholder="Tối đa 100 ký tự"><button>Gửi</button></form></div>
 <details class="booth"><summary>Cách chơi &amp; sinh tồn</summary>
 <p>Chạm ô viền vàng hoặc dùng phím mũi tên để đào và leo thang. Chạm quái hoặc nhấn Đánh (phím cách) khi đứng sát. Nhấn Về shop để về trại an toàn. Chạm NPC để mua hoặc bán.</p>
 <p>Đào hết 1.000 khối nhận 20 xu và tạo mỏ mới. Hang trống không tính. Quặng quý nằm sâu hơn. Đá bán theo nhóm 3, phần lẻ vẫn nằm trong balo.</p>
 <p>Đào và đánh làm đói. Đi lại, đào và đánh tiêu hao nước. Hết no mất 50 máu/giây, hết nước mất 100. Hết máu hồi sinh ở trại, giữ balo. Đặt đuốc từ balo khi ở dưới mỏ.</p>
 <p>Nhện phóng độc trong 6 ô. Tránh vòng đỏ khi quái bom đếm ngược. Zombie chạy nhanh hơn bạn 30%. Bộ xương bắn trong 4 ô và làm chậm.</p></details></div></div>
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
      if (panel.open && shop !== 4) show(shop);
      return;
    }
    loading.hidden = true;
    grid.hidden = false;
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
    if (!validChat(text)) return notify('Chỉ gửi chữ, số và dấu câu đơn giản. Không gửi link.');
    run(async () => {
      await store.send(p.name, text);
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
        if (offers.some(t => t.id === id)) report(e);
      })
      .finally(() => {
        if (status !== 'done') pending.delete(id);
      });
  }
  function renderDeals() {
    if (closed) return;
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
    hold = null;
    shop = i;
    body.replaceChildren();
    err.textContent = '';
    $('#booth-dialog h2').textContent =
      ['Bán quặng', 'Tiệm cuốc', 'Trang phục', 'Tạp hóa', 'Trung gian', 'Balo'][i] +
      ' · ' +
      fmt(p.coins) +
      ' xu';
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
    if (game.view.w.y !== -1) return notify('Nhấn Về shop để trở lại trại.');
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
    button('↑ Về shop', back),
    button('Balo', () => show(5)),
    button('Đánh', () => game.attack()),
  );
  const directions = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  Object.entries(directions).forEach(([key, d], i) => {
    const b = button(['← Trái', 'Phải →', '↑ Nhảy', '↓ Đào'][i], (e) => {
      if (!e.detail) game.move(...d);
    });
    b.onpointerdown = (e) => {
      b.setPointerCapture(e.pointerId);
      hold = key;
      game.move(...d);
    };
    b.onlostpointercapture = () => (hold = null);
    $('.pad').append(b);
  });
  function keydown(e) {
    if (!game || panel.open || /INPUT|SELECT/.test(e.target.tagName)) return;
    if (e.key in directions) {
      e.preventDefault();
      hold = e.key;
      if (!e.repeat) game.move(...directions[hold]);
    }
    if (e.key === ' ' && e.target.tagName !== 'BUTTON') {
      e.preventDefault();
      game.attack();
    }
  }
  function release() {
    hold = null;
  }
  canvas.onclick = (e) => {
    const r = canvas.getBoundingClientRect(),
      x = Math.floor((9 * (e.clientX - r.left)) / r.width),
      y = top + Math.floor((10 * (e.clientY - r.top)) / r.height);
    if (y < 0 && game.view.w.y < 0 && npcs.includes(x)) return booth(npcs.indexOf(x));
    if (game.view.w.mobs.some((m) => m.x === x && m.y === y && m.hp > 0)) return game.attack();
    game.dig(x, y);
  };
  const vitals = [...root.querySelectorAll('.vitals span')];
  function loop(now) {
    if (closed) return;
    frame = requestAnimationFrame(loop);
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (document.hidden) return;
    if (!panel.open) {
      if (hold && !game.view.job) game.move(...directions[hold]);
      game.tick(dt);
    }
    if (now - lastPaint < 32) return;
    lastPaint = now;
    const { w, job, pending } = game.view;
    top = Math.max(-4, Math.min(110, w.y - 4));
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
    });
    set($('#purse'), fmt(p.coins) + ' xu mỏ');
    set(
      $('.depth span'),
      (w.y < 0 ? 'Trại' : 'Tầng ' + (w.y + 1) + '/120') + ' · ' + Object.keys(p.dug).length + '/1.000',
    );
    set(
      $('.depth span:last-child'),
      picks[p.pick] + ' · ' + Object.keys(p.bag).length + '/' + p.slots + ' ô',
    );
    const m = w.mobs.find((m) => m.hp > 0 && Math.hypot(w.x - m.x, w.y - m.y) <= 2);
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
                  : 'Chạm ô viền vàng để đào hoặc di chuyển.',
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
    closed = true;
    cancelAnimationFrame(frame);
    stops.forEach((stop) => stop());
    window.removeEventListener('keydown', keydown);
    window.removeEventListener('keyup', release);
    window.removeEventListener('blur', pause);
    window.removeEventListener('pagehide', pause);
  };
}
