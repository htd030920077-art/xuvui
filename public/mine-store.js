import { apply, start, validName, validChat, prices } from './mine-core.js';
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
  async function act(p, op, arg) {
    await s.runTransaction(db, async (tx) => {
      const prev = (await tx.get(me)).data();
      if (op === 'dig' && prev.round !== p.round) throw Error('Đã sang mỏ mới.');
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
