"""허풍 벌레 NPC. 사람과 똑같이 view(seat)에 보이는 정보만으로 정한다.

판단의 뼈대는 "이 카드가 내 앞에 오면 얼마나 아픈가"(pain)이고, 단계가 오를수록
  1 거의 아무렇게나 한다. 참말을 자주 하고 잘 믿는다
  2 자기가 질 것 같은 카드만 조심한다
  3 보이는 카드를 세고 상대가 아파할 카드도 노리지만 자주 흔들린다
  4 상대가 어떻게 답할지 헤아려 덜 흔들린다
  5 상대가 지금까지 한 거짓말 버릇까지 읽는다
흔들림(blur)이 클수록 가장 좋은 수를 자주 놓친다. 높은 단계도 0이 아닌 까닭은
늘 같은 수를 두면 허풍이 읽히기 때문이다.
"""
import math

COPIES = 8
PLAIN = {"attack": 1.0, "count": True, "model": True, "habit": False, "growth": 2.0, "honest": 0.45, "heat": 3.0, "lies": 1.0}
LEVELS = {
    1: None,
    2: {**PLAIN, "blur": 8.0, "attack": 0.3, "count": False, "model": False},
    3: {**PLAIN, "blur": 10.0, "attack": 0.5},
    4: {**PLAIN, "blur": 5.0},
    5: {**PLAIN, "blur": 3.0, "growth": 2.7, "heat": 6.0, "habit": True},
}


def choose(view, seat, level, rng):
    """지금 차례인 seat가 할 행동(act에 넣을 dict)."""
    if level == 1:
        return simple(view, rng)
    mind = Mind(view, seat, LEVELS[level])
    options = mind.answers() if view["phase"] == "respond" else mind.offers()
    return pick(options, mind.blur, rng)


def simple(view, rng):
    if view["phase"] == "respond":
        if view["canPeek"] and rng.random() < 0.3:
            return {"type": "peek"}
        return {"type": "guess", "truth": rng.random() < 0.65}
    kind = view["card"] if view["phase"] == "relay" else rng.choice(view["hand"])
    claim = kind if rng.random() < 0.6 else rng.randrange(len(view["kinds"]))
    return offer(view, kind, rng.choice(view["targets"]), claim)


def offer(view, kind, to, claim):
    action = {"type": "offer", "to": to, "claim": claim}
    return action if view["phase"] == "relay" else {**action, "kind": kind}


def pick(options, blur, rng):
    """비용이 낮은 행동일수록 자주 고른다."""
    low = min(cost for cost, _ in options)
    weights = [math.exp(-min((cost - low) / blur, 50)) for cost, _ in options]
    return rng.choices([action for _, action in options], weights)[0]


class Mind:
    def __init__(self, view, seat, traits):
        self.v, self.me = view, seat
        self.kinds = range(len(view["kinds"]))
        for key, value in traits.items():
            setattr(self, key, value)

    def pain(self, seat, kind):
        """kind를 seat가 가져가면 얼마나 아픈가."""
        have, limit = self.v["table"][seat][kind], self.v["limit"]
        if have + 1 >= limit or not self.v["left"][seat]:
            return 60.0  # 바로 진다
        return self.growth ** (have + 5 - limit)

    def hidden(self, own):
        """종류별로 아직 어디 있는지 모르는 카드 수. own이면 내 손패도 뺀다."""
        if not self.count:
            return [4.0] * len(self.kinds)
        gone = [sum(row[k] for row in self.v["table"]) for k in self.kinds]
        mine = self.v["hand"] if own else []
        return [max(0, COPIES - gone[k] - mine.count(k)) for k in self.kinds]

    def belief(self, teller, claim, own=True):
        """teller가 claim이라고 말했을 때 카드의 종류별 확률."""
        honest, weight = self.honest, 6
        if self.habit:
            told, lied = self.v["habits"][teller]
            honest = (honest * weight + told) / (weight + told + lied)
        pool = self.hidden(own)
        mean = sum(pool) / len(pool) or 1
        odds = [(1 - honest) * pool[k] / mean / (len(pool) - 1) for k in self.kinds]
        odds[claim] = honest * min(1.5, pool[claim] / mean)
        total = sum(odds)
        return [x / total for x in odds] if total else [1 / len(pool)] * len(pool)

    def guess_costs(self, seat, teller, chance):
        """seat가 참/거짓이라고 답할 때의 비용."""
        claim = self.v["trail"][-1]["claim"] if seat == self.me else self.claim
        yes = no = 0.0
        for k in self.kinds:
            mine, theirs = self.pain(seat, k), self.attack * self.pain(teller, k)
            if k == claim:
                yes -= chance[k] * theirs
                no += chance[k] * mine
            else:
                yes += chance[k] * mine
                no -= chance[k] * theirs
        return yes, no

    def answers(self):
        step = self.v["trail"][-1]
        chance = self.belief(step["from"], step["claim"])
        yes, no = self.guess_costs(self.me, step["from"], chance)
        options = [(yes, {"type": "guess", "truth": True}), (no, {"type": "guess", "truth": False})]
        if self.v["canPeek"]:
            gone = {self.me, *self.v["seen"]}
            others = [i for i in range(len(self.v["left"])) if i not in gone]
            cost = 0.0
            for k in self.kinds:
                prey = max(self.pain(i, k) for i in others)
                cost += chance[k] * 0.5 * (self.pain(self.me, k) - self.attack * prey)
            options.append((cost, {"type": "peek"}))
        return options

    def believes(self, to, claim):
        """to가 claim이라는 말을 믿을 확률."""
        if not self.model:
            return 0.5
        self.claim = claim
        yes, no = self.guess_costs(to, self.me, self.belief(self.me, claim, own=False))
        return 1 / (1 + math.exp(max(-4, min(4, (yes - no) / self.heat))))

    def offers(self):
        v, options = self.v, []
        relay = v["phase"] == "relay"
        for to in v["targets"]:
            trust = [self.believes(to, c) for c in self.kinds]
            for kind in [v["card"]] if relay else sorted(set(v["hand"])):
                for claim in self.kinds:
                    caught = trust[claim] if claim == kind else 1 - trust[claim]
                    cost = caught * self.pain(self.me, kind) - (1 - caught) * self.attack * self.pain(to, kind)
                    if claim != kind:  # 참말과 거짓말이 엇비슷하게 섞이도록 거짓말 일곱 가지를 덜어 낸다
                        cost += self.lies * self.blur * math.log(len(self.kinds) - 1)
                    options.append((cost, offer(v, kind, to, claim)))
        return options
