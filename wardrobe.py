"""의상과 선물상자의 규칙: 옷 목록, 상자 수, 뽑기, 보장, 실타래, 주고받기.

여기 있는 것은 accounts와 clothes 표만 만진다. 표를 잇고 부르는 일은 records.py, 화면은 static/wardrobe.js가 맡는다.
옷의 그림은 static/clothes.js가 같은 이름으로 그린다.
"""
import json
import random

SLOTS = {"hat": "모자", "face": "얼굴", "top": "상의", "bottom": "하의", "suit": "한벌옷", "back": "등"}
RARITIES = {  # 이름, 기본 확률(%), 겹쳤을 때 받는 실타래, 교환에 드는 실타래
    "common": ("일반", 55, 1, 5), "fine": ("고급", 28, 2, 10), "rare": ("희귀", 12, 5, 25),
    "epic": ("영웅", 4, 15, 75), "legend": ("전설", 1, 40, 200),
}
RARE_BY, LEGEND_BY = 8, 50  # 이만큼 열 때까지는 반드시 나온다
COPIES = 2  # 같은 옷은 두 벌까지. 그다음부터 실타래가 된다
WELCOME = 3
SHORTEST = 120  # 이보다 빨리 끝난 판에는 상자가 없다(초)
LOWEST_BOT = 3  # NPC와만 한 판은 모두 이 단계 이상이어야 상자를 준다
DYES = [f"{family}{shade}" for family in ("pink", "black", "green", "yellow", "white") for shade in (1, 2, 3)]
DYEABLE = {"common", "fine"}

_LIST = {
    "common": {
        "hat": {"cap": "야구 모자", "beanie": "털모자", "bucket": "벙거지", "headband": "운동 머리띠", "straw": "밀짚모자"},
        "face": {"round_glasses": "동그란 안경", "square_glasses": "뿔테 안경", "bandaid": "볼 반창고", "star_sticker": "별 스티커"},
        "top": {"stripe_tee": "줄무늬 티", "plain_tee": "무지 티", "polo": "깃 달린 티", "sweatshirt": "맨투맨",
                "shirt": "셔츠", "knit": "꽈배기 니트", "sleeveless": "농구 조끼", "pajama_top": "잠옷 윗도리"},
        "bottom": {"jeans": "청바지", "shorts": "운동 반바지", "slacks": "면바지", "sweatpants": "추리닝 바지",
                   "skirt": "주름치마", "pajama_bottom": "잠옷 바지"},
        "back": {"backpack": "책가방"},
    },
    "fine": {
        "hat": {"beret": "베레모", "earmuffs": "귀마개", "headphones": "헤드폰", "chef_hat": "요리사 모자", "party_hat": "고깔모자"},
        "face": {"sunglasses": "선글라스", "heart_glasses": "하트 안경"},
        "top": {"hoodie": "후드 티", "bomber": "항공 점퍼", "varsity": "야구 점퍼", "cardigan": "가디건"},
        "bottom": {"cargo": "주머니 바지", "check_skirt": "체크 치마"},
        "suit": {"hanbok": "한복", "overalls": "멜빵바지"},
        "back": {"guitar": "통기타"},
    },
    "rare": {
        "hat": {"sheriff_hat": "보안관 모자", "turban": "상인의 터번", "gat": "갓"},
        "face": {"monocle": "외알 안경"},
        "top": {"tajja": "타짜 점퍼", "explorer": "탐험가 조끼"},
        "suit": {"zookeeper": "사육사 작업복", "baduk_master": "바둑 기사 도포"},
        "back": {"rug_cape": "양탄자 망토", "turtle_shell": "거북 등딱지"},
    },
    "epic": {
        "hat": {"smoke_hat": "연기 나는 굴뚝 모자", "crown_antler": "꽃 피는 사슴뿔 관"},
        "face": {"ember_mask": "불씨 가면"},
        "suit": {"ember_keeper": "불씨 지기의 갑옷", "engineer": "증기 기관사"},
        "back": {"butterfly": "나비 날개"},
    },
    "legend": {
        "hat": {"moon_halo": "달무리"},
        "suit": {"dragon_king": "용왕의 물결 예복", "night_sky": "밤하늘 도포"},
        "back": {"nine_dragon": "아홉 용의 기운"},
    },
}
ITEMS = {id: {"name": name, "slot": slot, "rarity": rarity}
         for rarity, slots in _LIST.items() for slot, items in slots.items() for id, name in items.items()}

# 새 표와 칸. 이 기능이 열릴 때 이미 있던 계정은 환영 상자를 바로 받고, 그 뒤의 계정은 사람과 첫 판을 끝내면 받는다.
SCHEMA = f"""
ALTER TABLE accounts ADD COLUMN IF NOT EXISTS boxes int NOT NULL DEFAULT {WELCOME};
ALTER TABLE accounts ALTER COLUMN boxes SET DEFAULT 0;
ALTER TABLE accounts ADD COLUMN IF NOT EXISTS welcomed boolean NOT NULL DEFAULT true;
ALTER TABLE accounts ALTER COLUMN welcomed SET DEFAULT false;
ALTER TABLE accounts ADD COLUMN IF NOT EXISTS yarn int NOT NULL DEFAULT 0;
ALTER TABLE accounts ADD COLUMN IF NOT EXISTS dry_rare int NOT NULL DEFAULT 0;
ALTER TABLE accounts ADD COLUMN IF NOT EXISTS dry_legend int NOT NULL DEFAULT 0;
ALTER TABLE accounts ADD COLUMN IF NOT EXISTS outfit text NOT NULL DEFAULT '{{}}';
CREATE TABLE IF NOT EXISTS clothes (
    account text REFERENCES accounts(id), item text, count int NOT NULL CHECK (count BETWEEN 1 AND {COPIES}),
    PRIMARY KEY (account, item));
"""


class Refused(Exception):
    """할 수 없는 일. 메시지는 화면에 그대로 보인다."""


# ── 계산 ─────────────────────────────────────────────


def boxes_for(minutes, result, people, bot_levels, seconds=None):
    """끝난 판 하나에 받는 상자 수. 지면 하나 적지만 한 개보다 적지는 않다."""
    if seconds is not None and seconds < SHORTEST:
        return 0
    if not people and min(bot_levels, default=0) < LOWEST_BOT:  # 상대 없이 혼자 한 판에도 주지 않는다
        return 0
    full = 1 if minutes <= 20 else 2 if minutes <= 50 else 3
    return max(1, full - 1) if result == "lose" else full


def roll(rng, dry_rare, dry_legend):
    """(옷, 새 dry_rare, 새 dry_legend). dry는 그 등급 없이 지나간 상자 수다."""
    names = list(RARITIES)
    if dry_legend + 1 >= LEGEND_BY:
        rarity = "legend"
    else:
        pool = names[2:] if dry_rare + 1 >= RARE_BY else names
        rarity = rng.choices(pool, [RARITIES[r][1] for r in pool])[0]
    item = rng.choice([id for id, i in ITEMS.items() if i["rarity"] == rarity])
    return item, 0 if rarity in names[2:] else dry_rare + 1, 0 if rarity == "legend" else dry_legend + 1


def bundle(data):
    """주고받을 것을 {"items": {옷: 수}, "boxes": 수}로 다듬는다."""
    data = data if isinstance(data, dict) else {}
    items, boxes = data.get("items") or {}, data.get("boxes") or 0
    if not isinstance(items, dict) or type(boxes) is not int or not 0 <= boxes <= 1000 or any(
            id not in ITEMS or type(n) is not int or not 1 <= n <= COPIES for id, n in items.items()):
        raise Refused("주고받을 수 없는 것이 들어 있어요.")
    return {"items": dict(items), "boxes": boxes}


def is_empty(b):
    return not b["items"] and not b["boxes"]


# ── 계정의 물건. 부르는 쪽이 한 묶음(transaction)으로 저장한다 ──


def lock(db, *accounts):
    """함께 바뀌는 계정들을 늘 같은 순서로 잠가, 서로 기다리다 멈추지 않게 한다."""
    for id in sorted(accounts):
        if db.execute("SELECT id FROM accounts WHERE id = %s FOR UPDATE", (id,)).fetchone() is None:
            raise Refused("없는 아이디예요.")


def owned(db, account):
    return dict(db.execute("SELECT item, count FROM clothes WHERE account = %s", (account,)).fetchall())


def outfit_of(db, account):
    return json.loads(db.execute("SELECT outfit FROM accounts WHERE id = %s", (account,)).fetchone()[0])


def state(db, account):
    boxes, yarn, dry_rare, dry_legend, outfit = db.execute(
        "SELECT boxes, yarn, dry_rare, dry_legend, outfit FROM accounts WHERE id = %s", (account,)).fetchone()
    return {"boxes": boxes, "yarn": yarn, "rare_in": RARE_BY - dry_rare, "legend_in": LEGEND_BY - dry_legend,
            "outfit": json.loads(outfit), "clothes": owned(db, account)}


def reward(db, account, boxes, with_people):
    """끝난 판의 상자를 준다. 준 수를 (판의 몫, 환영 상자)로 돌려준다."""
    lock(db, account)
    welcome = 0
    if with_people and boxes and not db.execute("SELECT welcomed FROM accounts WHERE id = %s", (account,)).fetchone()[0]:
        welcome = WELCOME
        db.execute("UPDATE accounts SET welcomed = true WHERE id = %s", (account,))
    db.execute("UPDATE accounts SET boxes = boxes + %s WHERE id = %s", (boxes + welcome, account))
    return boxes, welcome


def add(db, account, item, n=1):
    db.execute("INSERT INTO clothes (account, item, count) VALUES (%s, %s, %s)"
               " ON CONFLICT (account, item) DO UPDATE SET count = clothes.count + excluded.count", (account, item, n))


def open_box(db, account, rng=None):
    lock(db, account)
    boxes, dry_rare, dry_legend = db.execute(
        "SELECT boxes, dry_rare, dry_legend FROM accounts WHERE id = %s", (account,)).fetchone()
    if not boxes:
        raise Refused("열 상자가 없어요.")
    item, dry_rare, dry_legend = roll(rng or random.SystemRandom(), dry_rare, dry_legend)
    had = owned(db, account).get(item, 0)
    yarn = RARITIES[ITEMS[item]["rarity"]][2] if had >= COPIES else 0
    if not yarn:
        add(db, account, item)
    db.execute("UPDATE accounts SET boxes = boxes - 1, dry_rare = %s, dry_legend = %s, yarn = yarn + %s WHERE id = %s",
               (dry_rare, dry_legend, yarn, account))
    return {"item": item, "new": had == 0, "yarn": yarn}


def exchange(db, account, item):
    """실타래로 원하는 옷을 바꾼다."""
    if item not in ITEMS:
        raise Refused("없는 옷이에요.")
    lock(db, account)
    if owned(db, account).get(item, 0) >= COPIES:
        raise Refused("같은 옷은 두 벌까지만 가질 수 있어요.")
    price = RARITIES[ITEMS[item]["rarity"]][3]
    if db.execute("UPDATE accounts SET yarn = yarn - %s WHERE id = %s AND yarn >= %s RETURNING yarn", (price, account, price)).fetchone() is None:
        raise Refused("실타래가 모자라요.")
    add(db, account, item)


def wear(db, account, outfit):
    """outfit은 {자리: [옷, 염색 또는 None]}. 비운 자리는 기본 의상이 된다."""
    lock(db, account)
    have, clean = owned(db, account), {}
    for slot, worn in (outfit if isinstance(outfit, dict) else {}).items():
        item, dye = worn if isinstance(worn, list) and len(worn) == 2 else (None, None)
        if not isinstance(item, str) or item not in have or item not in ITEMS or ITEMS[item]["slot"] != slot:
            raise Refused("가지고 있지 않은 옷이에요.")
        if dye is not None and (dye not in DYES or ITEMS[item]["rarity"] not in DYEABLE):
            raise Refused("이 옷은 그렇게 염색할 수 없어요.")
        clean[slot] = [item, dye]
    if "suit" in clean:
        clean.pop("top", None), clean.pop("bottom", None)
    db.execute("UPDATE accounts SET outfit = %s WHERE id = %s", (json.dumps(clean), account))


def move(db, giver, taker, b, who):
    """한쪽의 물건을 다른 쪽으로 옮긴다. 모자라거나 넘치면 거절하고, 부르는 쪽이 모두 되돌린다."""
    if b["boxes"]:
        if db.execute("UPDATE accounts SET boxes = boxes - %s WHERE id = %s AND boxes >= %s RETURNING boxes",
                      (b["boxes"], giver, b["boxes"])).fetchone() is None:
            raise Refused(f"{who}의 상자가 모자라요.")
        db.execute("UPDATE accounts SET boxes = boxes + %s WHERE id = %s", (b["boxes"], taker))
    have = owned(db, giver)
    for item, n in b["items"].items():
        if have.get(item, 0) < n:
            raise Refused(f"{who}에게 {ITEMS[item]['name']}이(가) 모자라요.")
        if have[item] == n:
            db.execute("DELETE FROM clothes WHERE account = %s AND item = %s", (giver, item))
            outfit = {s: w for s, w in outfit_of(db, giver).items() if w[0] != item}  # 입고 있던 옷이면 벗는다
            db.execute("UPDATE accounts SET outfit = %s WHERE id = %s", (json.dumps(outfit), giver))
        else:
            db.execute("UPDATE clothes SET count = count - %s WHERE account = %s AND item = %s", (n, giver, item))


def deal(db, a, b, give, want=None):
    """a가 give를 b에게 주고 want를 받는다. want가 비어 있으면 선물이다."""
    give, want = bundle(give), bundle(want)
    if a == b:
        raise Refused("나와는 주고받을 수 없어요.")
    if is_empty(give):
        raise Refused("줄 것을 골라 주세요.")
    lock(db, a, b)
    move(db, a, b, give, "주는 사람")
    move(db, b, a, want, "받는 사람")
    for taker, got in ((b, give), (a, want)):  # 둘 다 내놓은 뒤에 더해야 같은 옷끼리도 바꿀 수 있다
        have = owned(db, taker)
        for item, n in got["items"].items():
            if have.get(item, 0) + n > COPIES:
                raise Refused(f"{ITEMS[item]['name']}은(는) 두 벌까지만 가질 수 있어요.")
            add(db, taker, item, n)
