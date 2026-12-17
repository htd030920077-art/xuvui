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
} from './mine-core.js?v=10';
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
  const rooms = s.collection(db, 'mineParties'),
    roomRef = (id) => s.doc(rooms, String(id));
  let session = '',
    cached = [];

  let current = '',
    offset = 0;
  const now = () => Date.now() + offset;
  const expired = (at) => (at?.toMillis?.() ?? 0) + LEASE <= now();
  function syncClock(snapshot, before) {
    const stamp = snapshot.data({ serverTimestamps: 'previous' })?.members?.[uid];
    if (stamp?.toMillis && !snapshot.metadata?.hasPendingWrites)
      offset = stamp.toMillis() - (before + Date.now()) / 2;
  }
  const active = (members) => Object.keys(members).filter((id) => !expired(members[id]));
  let base = 0,
    host = '';
  async function enter(id = uid) {
    const room = String(id);
    if (!/^[A-Za-z0-9_-]{1,128}$/.test(room)) throw Error('Mỏ không hợp lệ.');
    const ref = roomRef(room);
    const token = s.doc(rooms).id;
    let before;

    await s.runTransaction(db, async (tx) => {
      const p = (await tx.get(me)).data();
      const data = (await tx.get(ref)).data();
      const members = data?.members ?? {};
      if (room !== uid && (!members[room] || expired(members[room])))
        throw Error('Chủ mỏ chưa có mặt ở mỏ riêng.');
      const seed = data?.seed ?? p.seed,
        name = data?.name ?? p.name;
      let remove = '';
      if (!(uid in members) && Object.keys(members).length >= 5) {
        remove = Object.keys(members).find((k) => expired(members[k]));
        if (!remove) throw Error('Mỏ đã đủ 5 người.');
        delete members[remove];
      }
      if (p.room && p.partyVersion === 10 && p.room !== room) {
        const old = roomRef(p.room),
          data = (await tx.get(old)).data();
        if (data?.members[uid]) {
          delete data.members[uid];
          tx.update(old, { members: data.members, remove: '' });
          tx.delete(s.doc(old, 'players', uid));
        }
      }
      before = Date.now();
      tx.set(ref, { members: { ...members, [uid]: time() }, remove, seed, name });
      tx.update(me, {
        op: 'enter',
        trade: '',
        arg: 0,
        room,
        session: token,
        partyVersion: 10,
        starter: p.starter ?? 20,
        dug: {},
      });
    });
    current = room;
    session = token;
    cached = [];
    const snapshot = await s.getDocFromServer(ref);
    const info = snapshot.data();
    base = info.seed;
    host = info.name;
    syncClock(snapshot, before);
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
      tx.update(ref, { members, remove: '' });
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
          members = d.data({ serverTimestamps: 'previous' })?.members ?? {};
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
    let stopped = false;
    let updating = false;
    const timer = setInterval(async () => {
      if (updating) return;
      updating = true;
      try {
        const t = Date.now();
        await s.updateDoc(ref, new s.FieldPath('members', uid), time(), 'remove', '');
        const snap = await s.getDocFromServer(ref);
        if (!stopped) syncClock(snap, t);
      } catch (e) {
        if (!stopped && !['unavailable', 'deadline-exceeded'].includes(e.code)) err(e);
      } finally {
        updating = false;
      }
    }, 35000);
    return () => {
      stopped = true;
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
    const next = apply({ ...prev, ...terrain(current, p.round, [layer], base) }, op, arg, time());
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
  // Both directions of a friendship use the same document.
  const linkRef = (other) => ref('mineLinks', [uid, other].sort().join('~'));
  const linkDoc = (id) => ref('mineLinks', id);
  const otherId = (t) => (t.a === uid ? t.b : t.a);
  const people = s.collection(db, 'mineLinks');
  const links = (fn, err) =>
    watch(
      s.query(people, s.where('members', 'array-contains', uid)),
      (snapshot) => {
        fn(
          snapshot.docs.map((d) => {
            const t = d.data();
            return {
              ...t,
              id: d.id,
              other: otherId(t),
              name: t.a === uid ? t.to : t.from,
              incoming: t.b === uid,
              invite: t.b === uid ? t.inviteA : t.inviteB,
            };
          }),
        );
      },
      err,
    );
  async function addFriend(name) {
    const other = await read(ref('minerNames', name.trim().normalize('NFC').toLowerCase()));
    if (!other || other.uid === uid) throw Error('Hãy nhập tên một thợ mỏ khác.');
    const target = linkRef(other.uid);
    await s.runTransaction(db, async (tx) => {
      const existing = (await tx.get(target)).data();
      if (existing)
        throw Error(existing.status === 'friends' ? 'Hai bạn đã kết bạn.' : 'Đã có lời mời kết bạn.');
      const p = (await tx.get(me)).data();
      tx.set(target, {
        a: uid,
        b: other.uid,
        members: [uid, other.uid],
        from: p.name,
        to: other.name,
        status: 'pending',
        at: time(),
        inviteA: null,
        inviteB: null,
      });
    });
  }
  const acceptFriend = (id) => s.updateDoc(linkDoc(id), { status: 'friends', at: time() });
  const removeFriend = (id) => s.deleteDoc(linkDoc(id));
  function inviteFriend(link) {
    if (current !== uid) throw Error('Về mỏ riêng trước khi mời bạn.');
    return s.updateDoc(linkDoc(link.id), { [link.a === uid ? 'inviteA' : 'inviteB']: time() });
  }
  const inbox = (id) => s.collection(linkDoc(id), 'messages');
  const direct = (id, fn, err) =>
    watch(
      s.query(inbox(id), s.orderBy('at', 'desc'), s.limit(40)),
      (snap) => fn(snap.docs.map((d) => d.data()).reverse()),
      err,
    );
  async function whisper(id, name, text) {
    if (!validChat(text)) throw Error('Tin nhắn tối đa 100 ký tự, không gửi liên kết.');
    await s.addDoc(inbox(id), { uid, name, text, at: time() });
  }

  // A lobby seat lives only while its owner is interacting with the lobby.
  const hall = ref('mineLobby', 'main'),
    limit = ref('minerChatLimits', uid);
  let joined = null;
  const alive = (entry) => entry?.at && entry.at.toMillis() + 300000 > now();
  async function enterLobby() {
    const sent = await read(limit);
    await s.runTransaction(db, async (tx) => {
      const members = (await tx.get(hall)).data()?.members || {};
      const miner = (await tx.get(me)).data();
      let remove = '';
      if (!(uid in members) && Object.keys(members).length >= 100) {
        remove = Object.keys(members).find((k) => !alive(members[k]));
        if (!remove) throw Error('Sảnh đã đủ 100 người. Vui lòng thử lại sau.');
        delete members[remove];
      }
      members[uid] = { name: miner.name, at: time(), joined: time() };
      tx.set(hall, { members, remove });
    });
    const data = (await s.getDocFromServer(hall)).data();
    joined = data.members[uid].joined;
    return { joined, members: data.members, last: sent?.at?.toMillis() || 0 };
  }
  const lobbyMembers = (fn, err) => watch(hall, (d) => fn(d.data()?.members || {}), err);
  async function touchLobby() {
    if (!joined) return;
    await s.updateDoc(
      hall,
      new s.FieldPath('members', uid, 'at'),
      time(),
      new s.FieldPath('members', uid, 'joined'),
      joined,
      'remove',
      '',
    );
  }
  async function leaveLobby() {
    const token = joined;
    joined = null;
    if (!token) return;
    await s.runTransaction(db, async (tx) => {
      const members = (await tx.get(hall)).data()?.members;
      if (!members?.[uid]?.joined.isEqual(token)) return;
      delete members[uid];
      tx.set(hall, { members, remove: '' });
    });
  }
  async function send(name, text) {
    if (!validChat(text)) throw Error('Chỉ gửi văn bản tối đa 100 ký tự, không gửi liên kết.');
    const message = s.doc(chat);
    await s.runTransaction(db, async (tx) => {
      const last = (await tx.get(limit)).data()?.at;
      if (last && last.toMillis() + 5000 > now()) throw Error('Mỗi tin nhắn cách nhau ít nhất 5 giây.');
      tx.set(limit, { at: time(), id: message.id });
      tx.set(message, { uid, name, text, at: time() });
    });
  }
  const trades = s.collection(db, 'minerTrades');
  async function offer(p, user, give, want, amount) {
    const target = await read(ref('minerNames', user.trim().normalize('NFC').toLowerCase()));
    if (!target || target.uid === uid) throw Error('Hãy nhập tên một thợ mỏ khác.');
    if (!p.bag[give] || p.gear.includes(give)) throw Error('Hãy tháo trang bị cần đổi.');
    const value = want === '-' ? amount : prices[want];
    if (!Number.isSafeInteger(value) || value * 2 < prices[give] || value > prices[give] * 2)
      throw Error('Giá trị bên thấp hơn phải đạt ít nhất 50% bên kia.');
    const members = (await read(hall))?.members || {};
    if (!alive(members[uid]) || !alive(members[target.uid]))
      throw Error('Cả hai phải đang ở sảnh cộng đồng.');
    await s.addDoc(trades, {
      aJoined: members[uid].joined,
      bJoined: members[target.uid].joined,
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
    get base() {
      return base;
    },
    get host() {
      return host;
    },
    get uid() {
      return uid;
    },
    links,
    addFriend,
    acceptFriend,
    removeFriend,
    inviteFriend,
    direct,
    whisper,
    enterLobby,
    leaveLobby,
    touchLobby,
    lobbyMembers,
    alive,
    send,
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
  };
}
