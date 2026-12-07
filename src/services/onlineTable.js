/**
 * 房間資料在資料庫裡的拆分格式（純函式）
 * games/{roomId} = { public, hands: { [uid]: { cards, peek } }, secret: { deck, removedCard } }
 * public 只給房間成員讀；hands/{uid} 只給本人；secret 只有 Cloud Functions 能碰（見 database.rules.json）。
 */

const omit = (obj, keys) => Object.fromEntries(Object.entries(obj).filter(([k, v]) => !keys.includes(k) && v !== undefined));

/**
 * 完整房間 → 資料庫格式
 * @param {Object} room - 含 gameState 的完整房間
 * @returns {{public: Object, hands: Object, secret: Object}}
 */
export function splitRoom(room) {
  const { gameState } = room;
  if (!gameState) return { public: omit(room, ['gameState']), hands: {}, secret: {} };

  const players = gameState.players || {};
  const hands = {};
  const publicPlayers = {};
  Object.entries(players).forEach(([id, p]) => {
    const cards = p.hand || [];
    hands[id] = omit({ cards, peek: p.peek }, []);
    publicPlayers[id] = { ...omit(p, ['hand', 'peek']), handCount: cards.length };
  });
  const deck = gameState.deck || [];
  return {
    public: {
      ...omit(room, ['gameState']),
      gameState: {
        ...omit(gameState, ['deck', 'removedCard', 'players']),
        players: publicPlayers,
        deckCount: deck.length,
      },
    },
    hands,
    secret: omit({ deck, removedCard: gameState.removedCard ?? null }, []),
  };
}

/**
 * 資料庫格式 → 完整房間（Cloud Functions 使用）
 * @param {{public: Object, hands?: Object, secret?: Object}} table
 * @returns {Object} 完整房間
 */
export function mergeTable(table) {
  const room = { ...table.public };
  const gameState = room.gameState;
  if (!gameState) return room;
  const hands = table.hands || {};
  const secret = table.secret || {};
  const players = Object.fromEntries(Object.entries(gameState.players || {}).map(([id, p]) => {
    const own = hands[id] || {};
    return [id, omit({ ...omit(p, ['handCount']), hand: own.cards || [], peek: own.peek }, [])];
  }));
  room.gameState = {
    ...omit(gameState, ['deckCount']),
    players,
    deck: secret.deck || [],
    removedCard: secret.removedCard ?? null,
  };
  return room;
}

/**
 * 玩家畫面看到的房間：公開資料加上自己的手牌，在線狀態取自 presence
 * @param {Object} publicRoom - games/{id}/public
 * @param {Object|null} ownHand - games/{id}/hands/{uid}
 * @param {string} uid - 目前玩家
 * @param {Object|null} presence - presence/{roomId}
 * @returns {Object} 房間
 */
export function viewRoom(publicRoom, ownHand, uid, presence) {
  const online = presence || {};
  const players = Object.fromEntries(Object.entries(publicRoom.players || {})
    .map(([id, p]) => [id, { ...p, isOnline: Boolean(online[id]) }]));
  const room = { ...publicRoom, players };
  const gameState = publicRoom.gameState;
  if (!gameState) return room;
  const me = gameState.players?.[uid];
  room.gameState = {
    ...gameState,
    players: me
      ? { ...gameState.players, [uid]: omit({ ...me, hand: ownHand?.cards || [], peek: ownHand?.peek }, []) }
      : gameState.players,
  };
  return room;
}

/**
 * 大廳列表用的摘要
 * @param {Object} room - 完整房間或 public
 * @returns {Object}
 */
export function lobbySummary(room) {
  return {
    name: room.name,
    status: room.status,
    host: room.host,
    hostName: room.hostName ?? '',
    maxPlayers: room.maxPlayers,
    playerCount: Object.keys(room.players || {}).length,
    createdAt: room.createdAt ?? 0,
    version: room.version ?? 0,
  };
}
