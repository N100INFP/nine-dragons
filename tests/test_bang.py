import copy
import json
import random

import pytest

from games.bang import ROLES, Game
from games.base import Illegal
from games._bang_cards import CARDS, HEARTS, PEOPLE, SPADES


def ids(kind):
    return [i for i, c in enumerate(CARDS) if c[0] == kind]


def table(people, hands, roles=None, turn=0):
    """정해 둔 인물과 손패로 차린 판. 덱은 비우지 않고, 손패에 쓴 카드만 뺀다."""
    n = len(people)
    g = Game(n, {}, random.Random(3))
    g.people, g.roles = list(people), list(roles or ROLES[n])
    g.trio = n == 3
    g.max = [PEOPLE[p] + (r == "sheriff") for p, r in zip(g.people, g.roles)]
    g.hp, used = g.max[:], set()
    g.hands = []
    for kinds in hands:
        hand = []
        for kind in kinds:
            card = next(i for i in ids(kind) if i not in used)
            used.add(card)
            hand.append(card)
        g.hands.append(hand)
    g.table, g.trash, g.goods = [[] for _ in people], [], []
    g.deck = [i for i in range(len(CARDS)) if i not in used]
    g.turn, g.ready, g.shots, g.jobs, g.ask, g.events = turn, True, 0, [], None, []
    return g


def stack(g, *wanted):
    """덱 위에 (무늬, 숫자 조건)에 맞는 카드를 차례로 올린다."""
    for test in reversed(wanted):
        card = next(c for c in g.deck if test(*CARDS[c][1:]))
        g.deck.remove(card)
        g.deck.append(card)


def equip(g, seat, kind):
    card = next(c for c in g.deck if CARDS[c][0] == kind)
    g.deck.remove(card)
    g.table[seat].append(card)
    return card


def use(g, seat, kind, **more):
    card = next(c for c in g.hands[seat] if CARDS[c][0] == kind)
    g.act(seat, {"type": "play", "card": card, **more})


def reply(g, *kinds):
    seat = g.ask["seat"]
    g.act(seat, {"type": "reply", "cards": [next(c for c in g.hands[seat] if CARDS[c][0] == k) for k in kinds]})


heart = lambda s, r: s == HEARTS
other = lambda s, r: s != HEARTS and s != SPADES
bomb = lambda s, r: s == SPADES and 2 <= r <= 9
PLAIN = ["twin", "eagle", "recycle", "pocket"]  # 여기서 보는 규칙에 끼어들지 않는 인물


def test_deck_and_deal():
    assert len(CARDS) == 80 and len(ids("bang")) == 25 and len(ids("miss")) == 12
    for n in range(4, 8):
        g = Game(n, {}, random.Random(n))
        assert g.roles[g.turn] == "sheriff"
        assert sorted(g.roles) == sorted(ROLES[n])
        assert all(g.max[s] == PEOPLE[g.people[s]] + (g.roles[s] == "sheriff") for s in range(n))


def test_bang_range_limit_and_dodge():
    g = table(["tumbler", "gambler", "seer", "herb"], [["bang", "bang"], ["miss"], ["beer"], []])
    with pytest.raises(Illegal):
        use(g, 0, "bang", to=2)  # 거리 2
    use(g, 0, "bang", to=1)
    assert g.ask["kind"] == "dodge"
    reply(g, "miss")
    assert g.hp[1] == 4
    with pytest.raises(Illegal):
        use(g, 0, "bang", to=1)  # 한 차례에 한 장
    equip(g, 0, "rapid")
    use(g, 0, "bang", to=1)
    assert g.hp[1] == 3 and not g.ask  # 손패가 없으면 묻지 않고 맞는다


def test_distance():
    g = table(["far", "eagle", "herb", "seer", "twin"], [["beer"]] * 5)
    assert g.distance(2, 0) == 3 and g.distance(1, 0) == 1 and g.distance(1, 3) == 1
    equip(g, 2, "scope")
    equip(g, 0, "horse")
    assert g.distance(2, 0) == 3 and g.distance(0, 2) == 2
    g.alive[1] = False
    assert g.distance(0, 2) == 1


def test_barrels_and_fist():
    g = table(["fist", "cask", "seer", "herb"], [["bang"], ["miss", "miss"], [], []])
    equip(g, 1, "barrel")
    stack(g, heart, other)
    use(g, 0, "bang", to=1)
    assert g.ask["need"] == 1  # 나무통 하나가 한 장 몫을 했다
    reply(g, "miss")
    assert g.hp[1] == 4
    g = table(["fist", "herb", "seer", "cask"], [["bang"], ["miss"], [], []])
    use(g, 0, "bang", to=1)
    with pytest.raises(Illegal):
        reply(g, "miss")
    reply(g)
    assert g.hp[1] == 3


def test_flip_uses_both():
    g = table(["flip", "herb", "seer", "cask"], [["miss", "bang"], ["bang"], [], []])
    use(g, 0, "miss", to=1)
    reply(g)
    assert g.hp[1] == 3 and g.shots == 1
    g.turn, g.shots = 1, 0
    use(g, 1, "bang", to=0)
    reply(g, "bang")
    assert g.hp[0] == g.max[0]


def test_duel_and_grudge():
    g = table(["grudge", "gambler", "seer", "herb"], [["duel", "bang"], ["bang", "bang"], [], []])
    use(g, 0, "duel", to=1)
    reply(g, "bang")
    reply(g, "bang")
    reply(g, "bang")
    # 건 사람이 지면 자기 카드에 다친 것이라 손패를 가져오지 않는다.
    assert g.hp[0] == g.max[0] - 1 and g.hands[0] == []
    g = table(["herb", "grudge", "seer", "cask"], [["bang", "beer"], [], [], []])
    use(g, 0, "bang", to=1)
    assert g.hp[1] == 2 and len(g.hands[1]) == 1 and g.hands[0] == []


def test_wolves_gatling_feast():
    g = table(["herb", "flip", "seer", "gambler"], [["wolves", "gatling", "feast"], ["miss"], ["miss"], []])
    use(g, 0, "wolves")
    reply(g, "miss")  # 거꾸로 순이는 휙!을 탕!으로
    with pytest.raises(Illegal):
        reply(g, "miss")
    reply(g)
    assert g.hp == [5, 4, 3, 3]
    use(g, 0, "gatling")
    reply(g, "miss")
    assert g.hp == [5, 3, 3, 2]
    use(g, 0, "feast")
    assert g.hp == [5, 4, 4, 3]


def test_save_with_beer_then_ability():
    g = table(["herb", "tumbler", "seer", "cask"], [["bang"], ["beer"], [], []])
    g.hp[1] = 1
    use(g, 0, "bang", to=1)
    reply(g)
    assert g.ask["kind"] == "save"
    reply(g, "beer")
    assert g.hp[1] == 1 and len(g.hands[1]) == 1


def test_outlaw_reward_and_deputy_penalty():
    roles = ["sheriff", "outlaw", "deputy", "renegade", "outlaw"]
    g = table(["twin", "seer", "herb", "cask", "gambler"], [["bang", "duel", "beer"], [], [], [], []], roles)
    g.hp[1] = g.hp[2] = 1
    use(g, 0, "bang", to=1)
    assert not g.alive[1] and len(g.hands[0]) == 5
    equip(g, 0, "barrel")
    use(g, 0, "duel", to=2)
    assert not g.alive[2] and g.hands[0] == [] and g.table[0] == [] and not g.over


def test_crow_takes_everything():
    g = table(["twin", "seer", "crow", "cask"], [["bang"], ["store"], [], []], ["sheriff", "renegade", "outlaw", "outlaw"])
    g.hp[1] = 1
    equip(g, 1, "scope")
    use(g, 0, "bang", to=1)
    reply(g)
    assert len(g.hands[2]) == 2 and not g.alive[1]


@pytest.mark.parametrize("dead, last, winners", [([1, 2, 3], 1, [0]), ([2, 3, 0], 0, [1]), ([2, 0], 0, [2, 3])])
def test_victory(dead, last, winners):
    g = table(PLAIN, [["beer"]] * 4)  # 보안관, 배신자, 무법자, 무법자
    for s in dead:
        assert not g.over
        g.do_die(s, None)
    assert g.over and g.winners == winners


def test_trio():
    g = table(PLAIN[:3], [["bang", "bang"], [], []])  # 부관, 무법자, 배신자
    g.hp[1] = 1
    use(g, 0, "bang", to=1)
    assert not g.over and len(g.hands[0]) == 4  # 내 목표가 아니어도 석 장
    g.hp[2] = 1
    use(g, 0, "bang", to=2)
    if g.ask:
        reply(g)
    assert g.over and g.winners == [0]
    assert all(p["role"] for p in Game(3, {}, random.Random(1)).view(None)["players"])


def test_jail_and_dynamite():
    g = table(PLAIN, [["jail", "dynamite"], ["beer"], [], []])
    use(g, 0, "jail", to=1)
    stack(g, other)
    use(g, 0, "dynamite")
    g.act(0, {"type": "end", "cards": []})
    assert g.turn == 2 and not g.has(1, "jail")
    g = table(PLAIN, [["jail"], ["beer"], [], []], ["outlaw", "sheriff", "renegade", "outlaw"])
    with pytest.raises(Illegal):
        use(g, 0, "jail", to=1)
    g = table(PLAIN, [[], ["beer"], [], []], turn=3)
    equip(g, 0, "dynamite")
    stack(g, bomb)
    g.act(3, {"type": "end", "cards": []})
    assert g.hp[0] == 2 and g.turn == 0 and not g.has(0, "dynamite")
    g = table(PLAIN, [[], ["beer"], [], []], turn=3)
    equip(g, 0, "dynamite")
    stack(g, other)
    g.act(3, {"type": "end", "cards": []})
    assert g.hp[0] == 5 and g.has(1, "dynamite")


def test_draw_choices():
    g = table(["herb", "seer", "pocket", "recycle"], [["beer"], [], [], []])
    top = g.deck[-3:]
    g.act(0, {"type": "end", "cards": []})
    assert g.ask["cards"] == top[::-1]
    g.act(1, {"type": "reply", "card": top[0]})
    assert sorted(g.hands[1]) == sorted(top[1:]) and g.deck[-1] == top[0]
    g.act(1, {"type": "end", "cards": []})
    g.act(2, {"type": "reply", "source": 0})
    assert g.hands[0] == [] and len(g.hands[2]) == 2
    g.trash.append(g.deck.pop(0))
    last = g.trash[-1]
    g.act(2, {"type": "end", "cards": []})
    g.act(3, {"type": "reply", "source": "trash"})
    assert last in g.hands[3] and len(g.hands[3]) == 2


def test_steal_store_hand_limit():
    g = table(PLAIN, [["panic", "kick", "store"], ["beer"], [], []])
    gun = equip(g, 1, "long")
    use(g, 0, "panic", to=1, pick=gun)
    assert gun in g.hands[0]
    use(g, 0, "kick", to=1)
    assert g.hands[1] == []
    use(g, 0, "store")
    for _ in range(3):
        g.act(g.ask["seat"], {"type": "reply", "card": g.goods[0]})
    assert not g.goods and [len(h) for h in g.hands] == [2, 1, 1, 1]
    g.hp[0] = 1
    with pytest.raises(Illegal):
        g.act(0, {"type": "end", "cards": []})
    g.act(0, {"type": "end", "cards": g.hands[0][:1]})
    assert g.turn == 1


def test_bare_redraws():
    g = table(["bare", "eagle", "herb", "cask"], [["feast"], [], [], []])
    use(g, 0, "feast")
    assert len(g.hands[0]) == 1


def test_view_hides_secrets():
    g = Game(6, {}, random.Random(5))
    for seat in [None, *range(6)]:
        v = g.view(seat)
        for s, p in enumerate(v["players"]):
            assert (p["role"] is not None) == (s == seat or g.roles[s] == "sheriff")
        for e in v["events"]:
            if e["type"] == "draw" and e["seat"] != seat and e["source"] == "deck" and g.people[e["seat"]] != "gambler":
                assert e["cards"] == [None] * e["count"]


@pytest.mark.parametrize("players", range(3, 8))
def test_bots_keep_all_cards(players):
    """NPC끼리 끝까지 하는 동안 카드 80장이 사라지거나 늘지 않는다."""
    for seed in range(6):
        rng = random.Random(seed)
        g = Game(players, {}, rng)
        for _ in range(3000):
            if g.over:
                break
            seat = g.waiting()[0]
            g.act(seat, copy.deepcopy(g).bot(seat, 1 + seed % 5, rng, 9))
            cards = g.deck + g.trash + g.goods + sum(g.hands + g.table, []) + ((g.ask or {}).get("cards") or [])
            assert sorted(cards) == list(range(80))
            json.dumps(g.view(seat))
        assert g.over and g.winners
