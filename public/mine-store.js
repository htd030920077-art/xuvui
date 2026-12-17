import {
  epoch,
  LEASE,
  LAYER,
  terrain,
  apply,
  start,
  validName,
  validChat,
  prices,
} from './mine-core.js?v=9';
export function mineStore({ db, sdk: s, uid }) {
  const ref = (c, id) => s.doc(db, c, id),
    me = ref('miners', uid),
    wallet = ref('chickenFarms', uid);
  const time = s.serverTimestamp,
    read = async (r) => (await s.getDoc(r)).data();
  async function join(name) {
    if (!validName(name))
      throw Error('Tên chỉ gồm chữ và khoảng trắng, tối đa 15 ký tự và phải lịch sự.');
    const alias = ref('minerNames', name.toLowerCase());
    await s.runTransaction(db, async (tx) => {
      if ((await tx.get(alias)).exists()) throw Error('Tên đã có người dùng.');
      tx.set(alias, { uid, name });
      tx.set(me, start(name, Math.floor(Math.random() * 10000), time()));
    });
  }
  const rooms = s.collection(db, 'mineRooms'),
    roomRef = (id) => s.doc(rooms, String(id));
  let session = '',
    cached = [];

  let current = '',
    offset = 0;
  const now = () => Date.now() + offset;
  const expired = (at) => at.toMillis() + LEASE <= now();
  const active = (members) => Object.keys(members).filter((id) => !expired(members[id]));
  function directory(fn, err) {
    return watch(
      rooms,
      (snap) => fn(Object.fromEntries(snap.docs.map((d) => [d.id, d.data().members]))),
      err,
    );
  }
  async function enter(id) {
    const room = String(id);
    if (!/^([1-9]|[12][0-9]|30)$/.test(room)) throw Error('Không có máy chủ này.');
    const ref = roomRef(room);
    session = s.doc(rooms).id;
    cached = [];
    let before;

    await s.runTransaction(db, async (tx) => {
      const p = (await tx.get(me)).data();
      const members = (await tx.get(ref)).data()?.members ?? {};
      let remove = '';
      if (!(uid in members) && Object.keys(members).length >= 20) {
        remove = Object.keys(members).find((k) => expired(members[k]));
        if (!remove) throw Error('Máy chủ đã đầy. Hãy chọn máy chủ khác.');
        delete members[remove];
      }
      if (p.room && p.room !== room) {
        const old = roomRef(p.room),
          data = (await tx.get(old)).data();
        if (data?.members[uid]) {
          delete data.members[uid];
          tx.set(old, { members: data.members, remove: '' });
          tx.delete(s.doc(old, 'players', uid));
        }
      }
      before = Date.now();
      tx.set(ref, { members: { ...members, [uid]: time() }, remove });
      tx.update(me, {
        op: 'enter',
        trade: '',
        arg: 0,
        room,
        session,
        starter: p.starter ?? 20,
        dug: {},
      });
    });
    current = room;
    const info = (await s.getDocFromServer(ref)).data();
    offset = info.members[uid].toMillis() - (before + Date.now()) / 2;
    return epoch(now());
  }
  async function leave() {
    const room = current,
      token = session;
    current = '';
    if (!room) return;
    const ref = roomRef(room);
    await s.runTransaction(db, async (tx) => {
      const p = (await tx.get(me)).data();
      if (p.session !== token || p.room !== room) return;
      const members = (await tx.get(ref)).data().members;
      if (!members[uid]) return;
      delete members[uid];
      tx.set(ref, { members, remove: '' });
      tx.delete(s.doc(ref, 'players', uid));
    });
  }
  function listen(fn, err) {
    const ref = roomRef(current);
    let members = {},
      layers = [],
      peers = [];
    const emit = () =>
      fn({
        members,
        layers,
        peers: peers.filter((a) => a.id !== uid && members[a.id] && !expired(members[a.id])),
      });
    const stops = [
      watch(
        ref,
        (d) => {
          members = d.data()?.members ?? {};
          emit();
        },
        err,
      ),
      watch(
        s.collection(ref, 'layers'),
        (d) => {
          cached = layers = d.docs.map((x) => x.data());
          emit();
        },
        err,
      ),
      watch(
        s.query(s.collection(ref, 'players'), s.where('at', '>', s.Timestamp.fromMillis(now() - LEASE))),
        (d) => {
          peers = d.docs.map((x) => ({ ...x.data(), id: x.id }));
          emit();
        },
        err,
      ),
    ];
    const timer = setInterval(async () => {
      try {
        const t = Date.now();
        await s.updateDoc(ref, new s.FieldPath('members', uid), time(), 'remove', '');
        const snap = await s.getDocFromServer(ref);
        offset = snap.data().members[uid].toMillis() - (t + Date.now()) / 2;
      } catch (e) {
        err(e);
      }
    }, 35000);
    return () => {
      clearInterval(timer);
      stops.forEach((stop) => stop());
    };
  }
  function position(p, w) {
    return s.setDoc(s.doc(roomRef(current), 'players', uid), {
      name: p.name,
      x: w.x,
      y: w.y,
      face: w.face,
      round: w.round,
      session,
      at: time(),
    });
  }
  async function block(tx, prev, p, op, arg, fresh) {
    if (!current || prev.room !== current || prev.session !== session)
      throw Error('Cần vào lại máy chủ.');
    if (epoch(now()) !== p.round) throw Error('Đã sang mỏ mới.');
    const room = roomRef(current),
      b = String(Math.floor(arg / LAYER)),
      ref = s.doc(room, 'layers', b);
    // Patch a single field on established layers so simultaneous digs on different
    // tiles do not invalidate each other's transaction reads. Rules validate the commit.
    const known =
      !fresh && cached.find((l) => l.round === p.round && Math.floor(l.i / LAYER) === Number(b));
    const patch = known && Object.keys(known.dug).length < 499;
    const doc = patch ? known : (await tx.get(ref)).data(),
      layer = doc?.round === p.round ? doc : { dug: {}, torches: {} };
    // Only this shard is read. The final block of each shard also commits a completion flag.
    const next = apply({ ...prev, ...terrain(current, p.round, [layer]) }, op, arg, time());
    if (op === 'dig' && Object.keys(next.dug).length === 500) {
      const progress = s.doc(room, 'progress', 'complete'),
        old = (await tx.get(progress)).data();
      const done = { ...(old?.round === p.round ? old.done : {}), [b]: true };
      tx.set(progress, { done, round: p.round, b, at: time() });
      if (Object.keys(done).length === 13) next.coins += 20;
    }
    if (patch)
      tx.update(
        ref,
        new s.FieldPath(op === 'dig' ? 'dug' : 'torches', String(arg)),
        true,
        'by',
        uid,
        'i',
        arg,
        'at',
        time(),
      );
    else
      tx.set(ref, { dug: next.dug, torches: next.torches, round: p.round, by: uid, i: arg, at: time() });
    tx.update(me, {
      op,
      arg,
      trade: '',
      last: time(),
      bag: next.bag,
      starter: next.starter,
      coins: next.coins,
    });
  }
  async function act(p, op, arg) {
    const commit = (fresh) =>
      s.runTransaction(db, async (tx) => {
        const prev = (await tx.get(me)).data();
        if (op === 'dig' || op === 'torch') return block(tx, prev, p, op, arg, fresh);
        const next = apply(prev, op, arg, time());
        if (op === 'bank') {
          const w = (await tx.get(wallet)).data(),
            event = s.doc(s.collection(wallet, 'events'));
          if (w.coins < arg) throw Error('Ví không đủ xu.');
          tx.update(wallet, {
            coins: w.coins - arg,
            updatedAt: time(),
            lastAction: { kind: 'mine', eventId: event.id, henId: '0', cycles: 0, withdrawalId: '' },
          });
          tx.set(event, {
            kind: 'mine',
            coins: -arg,
            note: arg > 0 ? 'Chuyển xu vào mỏ' : 'Nhận xu từ mỏ',
            createdAt: time(),
          });
        }
        tx.set(me, next);
      });
    try {
      await commit(false);
    } catch (e) {
      if (!['dig', 'torch'].includes(op) || e.code !== 'permission-denied' || !cached.length) throw e;
      await commit(true);
    }
  }
  function watch(r, fn, err) {
    return s.onSnapshot(
      r,
      { includeMetadataChanges: true },
      (snap) => {
        if (!snap.metadata.hasPendingWrites) fn(snap);
      },
      err,
    );
  }
  const chat = s.collection(db, 'minerChat');
  const gifts = s.collection(db, 'mineGifts');
  function giftRef(input) {
    const code = input.trim().toUpperCase();
    if (!/^[A-Z0-9]{6,24}$/.test(code)) throw Error('Mã gồm 6–24 chữ cái A–Z và chữ số.');
    return s.doc(gifts, code);
  }
  async function createGift(input, coins, limit) {
    const gift = giftRef(input);
    await s.runTransaction(db, async (tx) => {
      if ((await tx.get(gift)).exists()) throw Error('Mã đã tồn tại. Hãy chọn mã khác.');
      tx.set(gift, { coins, limit, active: true, used: 0, createdAt: time() });
    });
  }
  async function redeem(input) {
    const gift = giftRef(input),
      receipt = s.doc(gift, 'claims', uid);
    return s.runTransaction(db, async (tx) => {
      const g = (await tx.get(gift)).data();
      if (!g?.active) throw Error('Mã không tồn tại hoặc đã bị khóa.');
      if ((await tx.get(receipt)).exists()) throw Error('Bạn đã nhận mã này.');
      if (g.used >= g.limit) throw Error('Mã đã hết lượt nhận.');
      tx.set(receipt, { at: time() });
      tx.update(gift, { used: g.used + 1 });
      tx.update(me, { coins: s.increment(g.coins), op: 'gift', arg: 0, trade: gift.id });
      return g.coins;
    });
  }
  const listGifts = async () =>
    (await s.getDocs(s.query(gifts, s.orderBy('createdAt', 'desc')))).docs.map((d) => ({
      code: d.id,
      ...d.data(),
    }));
  const toggleGift = (code, active) => s.updateDoc(giftRef(code), { active });
  const trades = s.collection(db, 'minerTrades');
  async function offer(p, user, give, want, amount) {
    const target = await read(ref('minerNames', user.trim().normalize('NFC').toLowerCase()));
    if (!target || target.uid === uid) throw Error('Hãy nhập tên một thợ mỏ khác.');
    if (!p.bag[give] || p.gear.includes(give)) throw Error('Hãy tháo trang bị cần đổi.');
    const value = want === '-' ? amount : prices[want];
    if (!Number.isSafeInteger(value) || value * 2 < prices[give] || value > prices[give] * 2)
      throw Error('Giá trị bên thấp hơn phải đạt ít nhất 50% bên kia.');
    await s.addDoc(trades, {
      a: uid,
      b: target.uid,
      from: p.name,
      to: target.name,
      give,
      want,
      amount: want === '-' ? amount : 0,
      status: 'open',
      at: time(),
      members: [uid, target.uid],
    });
  }
  async function respond(id, status) {
    const deal = ref('minerTrades', id);
    await s.runTransaction(db, async (tx) => {
      const t = (await tx.get(deal)).data();
      if (status === 'done') {
        for (const [who, out, incoming, delta] of [
          [t.a, t.give, t.want, t.amount],
          [t.b, t.want, t.give, -t.amount],
        ]) {
          const changes = { trade: id, op: 'swap', arg: 0 };
          if (delta) changes.coins = s.increment(delta);
          if (out !== '-') changes['bag.' + out] = s.deleteField();
          if (incoming !== '-') changes['bag.' + incoming] = s.increment(1);
          tx.update(ref('miners', who), changes);
        }
      }
      tx.update(deal, { status, at: time() });
    });
  }
  return {
    enter,
    leave,
    listen,
    directory,
    position,
    active,
    now,
    get session() {
      return session;
    },
    join,
    createGift,
    redeem,
    listGifts,
    toggleGift,
    act,
    offer,
    respond,
    player: (fn, err) => watch(me, (d) => fn(d.data()), err),
    messages: (fn, err) =>
      watch(
        s.query(chat, s.orderBy('at', 'desc'), s.limit(40)),
        (d) => fn(d.docs.map((x) => x.data()).reverse()),
        err,
      ),
    offers: (fn, err) =>
      watch(
        s.query(trades, s.where('members', 'array-contains', uid)),
        (d) =>
          fn(
            d.docs
              .map((x) => ({ ...x.data(), id: x.id }))
              .filter((t) => ['open', 'waiting'].includes(t.status)),
          ),
        err,
      ),
    async send(name, text) {
      if (!validChat(text)) throw Error('Chỉ gửi văn bản tối đa 100 ký tự, không gửi liên kết.');
      await s.addDoc(chat, { uid, name, text, at: time() });
    },
  };
}
