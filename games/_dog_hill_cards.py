"""살랑 언덕의 카드. 견종 이름과 특징은 실제 개를 바탕으로 했고, 묘기와 수치는 이 게임을 위해 새로 만들었다."""

TREATS = ("뼈다귀", "고구마", "육포")
GROUPS = {"herd": "양치기", "hunt": "사냥꾼", "work": "일꾼", "lap": "무릎", "spitz": "뾰족귀"}
STATS = ("달리기", "재주", "애교")

# 묘기: (이름, 값...). 설명 글과 점수는 아래 함수가 묘기에서 만들어 내므로 규칙과 어긋나지 않는다.
WALK = {"treat", "least", "heart", "lead", "tail", "pals", "beside", "trade", "wake", "alert",
        "leash", "share", "coupon", "dig"}


def text(t):
    op, a = t[0], t[1:]
    return {
        "treat": lambda: f"{TREATS[a[0]]} {a[1]}개",
        "least": lambda: f"내게 가장 적은 간식 {a[0]}개",
        "heart": lambda: f"하트 {a[0]}개",
        "lead": lambda: f"산책 맨 앞이면 하트 {a[0]}개, 아니면 1개",
        "tail": lambda: f"산책 맨 뒤면 하트 {a[0]}개",
        "pals": lambda: f"함께 산책하는 다른 {GROUPS[a[0]]}마다 하트 {a[1]}개",
        "beside": lambda: f"바로 옆의 {GROUPS[a[0]]}마다 하트 {a[1]}개",
        "trade": lambda: f"{TREATS[a[0]]} 1개를 내고 하트 {a[1]}개",
        "wake": lambda: "잠든 다른 개 중 맨 왼쪽을 깨움",
        "alert": lambda: f"하트 {a[0]}개, 산책해도 잠들지 않음",
        "leash": lambda: f"하트 {a[0]}개, 한 마리 더 산책" if a[0] else "한 마리 더 산책",
        "share": lambda: f"모두 가장 적은 간식 1개, 나는 하트 {a[0]}개",
        "coupon": lambda: "초대장 1장 (다음 입양 때 간식 1개 할인)",
        "dig": lambda: f"무작위 간식 {a[0]}개",
        "nap_heart": lambda: f"낮잠 잘 때: 하트 {a[0]}개",
        "nap_least": lambda: f"낮잠 잘 때: 가장 적은 간식 {a[0]}개",
        "new_treat": lambda: f"입양하면: {TREATS[a[0]]} {a[1]}개",
        "new_wake": lambda: "입양하면: 내 개를 모두 깨움",
        "end_group": lambda: f"끝날 때: 내 {GROUPS[a[0]]}마다 {a[1]}점",
        "end_kinds": lambda: f"끝날 때: 내 무리 종류마다 {a[0]}점",
        "join_walk": lambda: "덩달아: 남이 산책하면 가장 적은 간식 1개",
        "join_adopt": lambda: "덩달아: 남이 입양하면 하트 1개",
        "join_nap": lambda: "덩달아: 남이 낮잠을 자면 하트 2개",
    }[op]()


def short(t):
    """작은 카드에 적는 짧은 글."""
    op, a = t[0], t[1:]
    g = GROUPS.get(a[0]) if a and isinstance(a[0], str) else ""
    return {
        "treat": lambda: f"{TREATS[a[0]]} +{a[1]}", "least": lambda: f"부족한 간식 +{a[0]}",
        "heart": lambda: f"하트 +{a[0]}", "lead": lambda: f"맨 앞 하트 +{a[0]}", "tail": lambda: f"맨 뒤 하트 +{a[0]}",
        "pals": lambda: f"함께 {g} 하트 +{a[1]}", "beside": lambda: f"옆 {g} 하트 +{a[1]}",
        "trade": lambda: f"{TREATS[a[0]]} 내고 하트 +{a[1]}", "wake": lambda: "친구 깨우기",
        "alert": lambda: f"하트 +{a[0]}, 안 잠", "leash": lambda: f"하트 +{a[0]}, 줄 +1" if a[0] else "줄 +1",
        "share": lambda: f"간식 나눔, 하트 +{a[0]}", "coupon": lambda: "초대장 +1", "dig": lambda: f"땅파기 +{a[0]}",
        "nap_heart": lambda: f"낮잠에 하트 +{a[0]}", "nap_least": lambda: f"낮잠에 간식 +{a[0]}",
        "new_treat": lambda: f"올 때 {TREATS[a[0]]} +{a[1]}", "new_wake": lambda: "올 때 모두 깨움",
        "end_group": lambda: f"끝에 {g} +{a[1]}점", "end_kinds": lambda: f"끝에 무리 +{a[0]}점",
        "join_walk": lambda: "덩달아 간식 +1", "join_adopt": lambda: "덩달아 하트 +1", "join_nap": lambda: "덩달아 하트 +2",
    }[op]()


def worth(t):
    """묘기의 어림값(점). 카드 점수와 NPC의 판단에 쓴다."""
    op, a = t[0], t[1:]
    return {
        "treat": lambda: 0.8 * a[1], "least": lambda: 0.9 * a[0], "heart": lambda: a[0],
        "lead": lambda: a[0] * 0.75, "tail": lambda: a[0] * 0.7, "pals": lambda: 1.1 * a[1],
        "beside": lambda: 1.0 * a[1], "trade": lambda: a[1] - 1, "wake": lambda: 1.4,
        "alert": lambda: a[0] + 0.8, "leash": lambda: a[0] + 0.9, "share": lambda: a[0] + 0.5,
        "coupon": lambda: 0.9, "dig": lambda: 0.8 * a[0], "nap_heart": lambda: a[0] * 0.8,
        "nap_least": lambda: 0.7 * a[0], "new_treat": lambda: 0.3 * a[1], "new_wake": lambda: 0.9,
        "end_group": lambda: 0.9 * a[1], "end_kinds": lambda: 1.2 * a[0],
        "join_walk": lambda: 1.3, "join_adopt": lambda: 1.4, "join_nap": lambda: 1.5,
    }[op]()


# id | 이름 | 무리 | 크기 | 값(b p j) | 달리기 재주 애교 | 묘기 | 귀,털색,둘째 색,무늬,특징 | 한 줄 소개
BASE = """
border|보더 콜리|herd|2|bpj|330|leash 1|semi,#2b2b30,#fbfaf6,blaze,|눈빛만으로 양 떼를 움직이는 것으로 유명해요
corgi|웰시 코기|herd|1|bp|113|pals herd 1|up,#d98a45,#fff8ec,blaze,|다리가 짧아 소의 뒷발질을 피하기 좋았어요
sheltie|셰틀랜드 시프도그|herd|1|bp|221|least 1|semi,#b9793f,#fff8ec,blaze,fluff|스코틀랜드 북쪽 셰틀랜드 제도에서 왔어요
collie|러프 콜리|herd|3|bpp|212|heart 2|semi,#c08447,#fffaf0,blaze,fluff|길고 풍성한 갈기털이 추위를 막아 줘요
gsd|저먼 셰퍼드|herd|3|bjj|220|alert 1|up,#b67c42,#33292a,dark,|경찰견과 안내견으로도 널리 활약해요
aussie|오스트레일리언 셰퍼드|herd|2|bpj|320|wake|flop,#77808c,#fbf5ea,blaze,fluff|이름과 달리 미국에서 다듬어진 품종이에요
oes|올드 잉글리시 시프도그|herd|3|ppp|103|nap_heart 2|flop,#9aa3ad,#ffffff,half,shaggy|눈을 덮는 털이 눈사람 같아요
heeler|오스트레일리언 캐틀 도그|herd|2|bj|310|tail 3|up,#6f7d8f,#c78a58,tan,|먼 길을 걸으며 소 떼를 몰던 개예요
malinois|벨지안 말리누아|herd|3|bjj|330|lead 3|up,#c58a4e,#2c2526,dark,slim|몸놀림이 빨라 여러 나라에서 특수견으로 일해요
beardie|비어디드 콜리|herd|2|pp|212|treat 1 2|flop,#8f8b88,#ffffff,half,shaggy|턱의 긴 털이 수염처럼 보여요
puli|풀리|herd|2|bpp|221|beside herd 1|flop,#2c2a2d,#2c2a2d,plain,cords|끈처럼 꼬인 털이 온몸을 덮어요
bouvier|부비에 데 플랑드르|herd|3|bpj|112|end_group herd 1|button,#4a4644,#6a6460,plain,beard|벨기에와 프랑스의 농장에서 수레도 끌었어요
beagle|비글|hunt|1|bj|212|dig 1|long,#b5713a,#fffaf0,blaze,|꼬리 끝이 하얘서 풀숲에서도 잘 보여요
golden|골든 리트리버|hunt|3|bpp|113|share 1|flop,#dca85c,#f3d7a2,muzzle,fluff|물어 온 것을 살살 다루는 부드러운 입을 가졌어요
lab|래브라도 리트리버|hunt|3|bpj|222|treat 2 2|flop,#ecd19b,#f8e8c5,muzzle,|발가락 사이에 물갈퀴가 있어 헤엄을 잘 쳐요
cocker|코커 스패니얼|hunt|1|pp|113|treat 1 1|long,#c98544,#e2a868,muzzle,fluff|멧도요 사냥에서 이름이 왔다고 해요
pointer|포인터|hunt|3|bj|320|lead 3|flop,#7b452a,#fffaf2,spots,slim|사냥감을 찾으면 멈춰 서서 방향을 가리켜요
basset|바셋 하운드|hunt|2|jj|013|dig 2|long,#a8622f,#fff6e8,blaze,droopy|후각이 아주 뛰어난 개로 손꼽혀요
dachs|닥스훈트|hunt|1|bj|122|dig 1|long,#59311f,#bb7440,tan,slim|이름은 독일어로 오소리 개라는 뜻이에요
greyhound|그레이하운드|hunt|3|bjj|401|alert 1|fold,#a6a3a4,#d8d5d3,muzzle,slim|개 가운데 가장 빠른 품종으로 알려져 있어요
weim|바이마라너|hunt|3|pjj|311|pals hunt 1|flop,#9c8f8a,#ada19b,muzzle,slim|은빛 털 때문에 회색 유령이라는 별명이 있어요
setter|아이리시 세터|hunt|3|bpj|312|heart 2|long,#9a3f1f,#ab4e2a,plain,fluff|햇빛을 받으면 털이 붉은 밤색으로 빛나요
vizsla|비즐라|hunt|2|bp|311|tail 3|flop,#b9602f,#c9743f,plain,slim|헝가리에서 온 적갈색 사냥개예요
jack|잭 러셀 테리어|hunt|1|bj|321|wake|button,#b8743c,#ffffff,patch,|몸집은 작아도 높이 뛰어오르기로 유명해요
bernese|버니즈 마운틴 도그|work|3|bppj|113|share 2|flop,#262326,#fffaf2,tri,fluff|스위스 농가에서 우유 수레를 끌었어요
newfie|뉴펀들랜드|work|3|ppjj|123|heart 3|flop,#2a2627,#383335,plain,fluff|물에 빠진 사람을 구한 이야기가 많아요
saint|세인트 버나드|work|3|ppjj|113|wake|flop,#a9582c,#fffaf2,blaze,droopy|알프스 고갯길에서 길 잃은 여행자를 찾았어요
rott|로트바일러|work|3|bjj|221|trade 2 4|flop,#252122,#a8602e,tan,|옛날에는 소를 몰고 수레를 끌었어요
dober|도베르만|work|3|bjj|321|lead 3|up,#292324,#a65f30,tan,slim|이 품종을 만든 사람의 이름을 그대로 땄어요
boxer|복서|work|3|bbj|221|trade 0 4|button,#c0803f,#2d2526,dark,flat|앞발을 들고 노는 모습이 권투 선수 같아요
dane|그레이트 데인|work|3|bbjj|212|heart 3|flop,#b9b6b4,#2b2829,spots,slim|이름은 덴마크를 뜻하지만 독일에서 자리 잡았어요
schnauzer|미니어처 슈나우저|work|1|bp|122|coupon|button,#72726f,#f0eee8,muzzle,beard|이름은 주둥이와 콧수염을 뜻하는 독일어에서 왔어요
pyrenees|그레이트 피레니즈|work|3|bppj|112|nap_least 2|flop,#fffdf6,#f1e5cf,plain,fluff|밤새 깨어 산속의 양 떼를 지켰어요
mastiff|잉글리시 마스티프|work|3|bpjj|112|end_kinds 1|flop,#cfa268,#2d2524,dark,droopy|세상에서 가장 무거운 품종 가운데 하나예요
leon|레온베르거|work|3|ppj|122|pals work 1|flop,#b97b3d,#2f2624,dark,fluff|독일 도시 레온베르크에서 이름을 땄어요
pwd|포르투갈 워터 도그|work|2|bpj|231|beside work 1|flop,#322c2c,#fffaf2,muzzle,curl|어부의 배에 함께 타 그물 일을 도왔어요
maltese|몰티즈|lap|1|pp|014|heart 1|flop,#ffffff,#f7f1e8,plain,silky|지중해 지역에서 오래전부터 사랑받았어요
poodle|토이 푸들|lap|1|bp|132|least 1|flop,#b56e3e,#c27d4b,plain,curl|푸들은 원래 물에서 사냥감을 물어 왔어요
shihtzu|시추|lap|1|pp|014|nap_heart 1|flop,#c79a66,#ffffff,blaze,silky|이름은 사자 개라는 뜻의 중국어에서 왔어요
yorkie|요크셔 테리어|lap|1|bj|123|beside lap 1|up,#c98a4b,#59626e,crown,silky|공장과 광산에서 쥐를 잡던 작은 일꾼이었어요
chihuahua|치와와|lap|1|j|113|alert 1|bat,#dcb078,#f7e6c8,muzzle,|멕시코의 주 이름을 딴 아주 작은 개예요
pug|퍼그|lap|1|pj|014|trade 1 3|button,#dcbb8a,#2b2626,dark,flat|이마의 주름이 매력이에요
frenchie|프렌치 불도그|lap|1|pj|013|nap_least 1|bat,#8b8f98,#a5a8b0,muzzle,flat|박쥐 날개처럼 큰 귀가 쫑긋해요
bichon|비숑 프리제|lap|1|ppj|024|pals lap 1|flop,#ffffff,#fdf7ee,plain,puff|솜사탕처럼 둥근 털 모양으로 유명해요
cavalier|카발리에 킹 찰스 스패니얼|lap|1|bp|113|share 1|long,#ad5a2b,#fffaf2,blaze,silky|영국 왕 찰스 2세가 사랑한 스패니얼에서 이름을 땄어요
papillon|파피용|lap|1|bp|231|coupon|bat,#a8622f,#fffaf2,blaze,tufts|이름은 프랑스어로 나비예요
havanese|하바니즈|lap|1|pp|123|leash 0|flop,#d9bd94,#f5ead7,muzzle,silky|쿠바의 수도 아바나에서 이름이 왔어요
boston|보스턴 테리어|lap|1|bj|122|end_group lap 1|bat,#29262a,#ffffff,blaze,flat|턱시도를 입은 듯한 무늬가 있어요
jindo|진돗개|spitz|2|bjj|321|alert 2|up,#e0b273,#fff3da,mask,|전라남도 진도에서 온 천연기념물이에요
sapsal|삽살개|spitz|2|ppj|123|end_group spitz 1|flop,#c9a469,#dbbd88,plain,shaggy|눈을 덮는 긴 털을 가진 우리나라 토종개예요
pungsan|풍산개|spitz|2|bpj|321|heart 2|up,#fffaf0,#f0e2c8,mask,|함경도 풍산 지방에서 호랑이도 겁내지 않았다고 전해요
donggyeong|동경이|spitz|2|bp|222|tail 3|up,#d39a58,#f9e7c9,mask,|꼬리가 아주 짧거나 없는 경주의 토종개예요
shiba|시바견|spitz|1|bj|213|beside spitz 1|up,#d58a45,#fff5e4,mask,|기분이 상하면 비명 같은 소리를 내기도 해요
akita|아키타견|spitz|3|bjj|212|trade 2 4|up,#c77b40,#fff5e6,mask,fluff|주인을 오래 기다린 하치가 이 품종이에요
husky|시베리안 허스키|spitz|3|bbj|411|leash 1|up,#5c6470,#ffffff,mask,blue|추운 땅에서 썰매를 끌고 먼 길을 달려요
malamute|알래스칸 맬러뮤트|spitz|3|bbjj|312|pals spitz 1|up,#474a52,#ffffff,mask,fluff|무거운 짐을 실은 썰매를 끌던 힘센 개예요
samoyed|사모예드|spitz|3|bpp|114|least 2|up,#ffffff,#fbf2e2,plain,fluff|입꼬리가 올라가 늘 웃는 얼굴 같아요
pom|포메라니안|spitz|1|pp|114|new_treat 0 2|up,#e09a52,#f8d7a2,mask,puff|커다란 썰매개들과 먼 친척이에요
chow|차우차우|spitz|2|ppj|103|nap_heart 2|up,#b8672f,#d08a4e,muzzle,puff|혀가 검푸른색인 개로 유명해요
basenji|바센지|spitz|1|bj|221|new_wake|up,#b9652f,#fff7ea,blaze,slim|거의 짖지 않고 요들 같은 소리를 내요
"""

WORLD = """
briard|브리아르|herd|3|bpp|212|join_walk|semi,#b98a55,#cda574,plain,shaggy|프랑스에서 양을 몰고 지키던 긴 털의 개예요
kelpie|켈피|herd|2|bj|420|join_adopt|up,#5f3423,#a8683a,tan,slim|양 떼의 등을 밟고 건너가기도 해요
komondor|코몬도르|herd|3|ppj|112|join_nap|flop,#fbf6e9,#f0e7d2,plain,cords|하얀 끈 같은 털이 대걸레를 닮았어요
saluki|살루키|hunt|3|bjj|401|join_walk|long,#e1c08c,#f5e4c4,muzzle,slim|아주 오래된 사냥개 품종으로 꼽혀요
afghan|아프간 하운드|hunt|3|bpj|312|join_adopt|long,#d9b27b,#3a2c28,dark,silky|비단 같은 긴 털로 산악 지대의 추위를 견뎠어요
otter|오터하운드|hunt|3|pjj|122|join_nap|long,#a27a4d,#5a4a40,half,shaggy|지금은 아주 드물게 남은 물가의 사냥개예요
tibetan|티베탄 마스티프|work|3|bpjj|112|join_nap|flop,#2a2425,#a4622f,tan,puff|높은 산의 마을과 가축을 지켰어요
swissy|그레이터 스위스 마운틴 도그|work|3|bpj|212|join_adopt|flop,#2a2526,#fffaf2,tri,|버니즈 마운틴 도그의 털 짧은 친척이에요
lagotto|라고토 로마뇰로|work|2|bp|132|join_walk|flop,#c7a27a,#ead9c0,muzzle,curl|땅속의 송로버섯을 찾는 이탈리아 개예요
peke|페키니즈|lap|1|pp|013|join_nap|flop,#cf9a5d,#2f2625,dark,puff|옛 중국 황실에서 귀하게 길렀어요
crested|차이니스 크레스티드|lap|1|pj|123|join_adopt|bat,#d2a493,#fffaf0,crown,slim|몸에는 털이 거의 없고 머리와 발에만 있어요
coton|코통 드 툴레아르|lap|1|pp|023|join_walk|flop,#fffefa,#efe6da,muzzle,puff|이름처럼 목화솜 같은 털을 가졌어요
shikoku|시코쿠견|spitz|2|bjj|321|join_walk|up,#8b7059,#fff1da,mask,|일본 시코쿠 산지에서 멧돼지를 쫓았어요
elkhound|노르웨이 엘크하운드|spitz|2|bbj|311|join_adopt|up,#7e8286,#d8d9d7,mask,fluff|북유럽 숲에서 큰 사슴을 쫓던 개예요
finnish|핀란드 스피츠|spitz|1|bj|222|join_nap|up,#cc7435,#efb37c,mask,|빠르게 이어 짖는 소리가 유명해요
"""

# 놀이터 확장: 산책이 지나가면 언제나 움직이고, 줄 길이를 쓰지 않는다
TOYS = {
    "seesaw": ("시소", "bp", ("heart", 1)), "tunnel": ("터널", "pj", ("least", 1)),
    "bowl": ("시원한 물그릇", "bpj", ("wake",)), "sandbox": ("모래밭", "bj", ("dig", 1)),
    "hurdle": ("허들", "bbj", ("heart", 2)), "slide": ("미끄럼틀", "ppj", ("heart", 2)),
    "mailbox": ("우체통", "pp", ("coupon",)), "ballpit": ("공 풀장", "jj", ("least", 1)),
    "bonetree": ("뼈다귀 나무", "bb", ("treat", 0, 1)), "bench": ("간식 벤치", "jp", ("trade", 1, 3)),
}

WEATHER = {
    "sunny": ("화창한 햇살", "산책 줄이 한 마리 길어요"),
    "rain": ("보슬비", "낮잠을 자면 하트 2개"),
    "wind": ("산들바람", "남은 접시에 간식이 2개씩 늘어요"),
    "snow": ("함박눈", "산책하는 뾰족귀와 일꾼마다 하트 1개"),
    "bloom": ("꽃바람", "산책하는 무릎과 양치기마다 하트 1개"),
    "rainbow": ("무지개", "입양할 때 간식 1개 할인"),
}

SHOWS = {
    "run": ("달리기 대회", "깨어 있는 개의 달리기 합"), "trick": ("재주 대회", "깨어 있는 개의 재주 합"),
    "charm": ("애교 대회", "깨어 있는 개의 애교 합"), "kinds": ("모둠 행진", "깨어 있는 개의 무리 종류 수"),
    "awake": ("반짝 눈 대회", "깨어 있는 개의 수"), "big": ("듬직 대회", "깨어 있는 큰 개의 수"),
    "small": ("꼬마 대회", "깨어 있는 작은 개의 수"),
}

# 비밀 소원: 끝날 때 (세는 것, 하나마다 점수, 최대 점수)
WISHES = {
    **{g: (f"{name}의 친구", f"{name}마다 2점 (최대 8점)", 2, 8) for g, name in GROUPS.items()},
    "small": ("작은 발자국", "작은 개마다 1점 (최대 7점)", 1, 7),
    "big": ("커다란 발자국", "큰 개마다 1점 (최대 7점)", 1, 7),
    "pairs": ("단짝 산책", "바로 옆에 붙은 같은 무리 한 쌍마다 2점 (최대 8점)", 2, 8),
    "awake": ("밤을 지새운 언덕", "깨어 있는 개마다 1점 (최대 7점)", 1, 7),
    "treats": ("가득 찬 찬장", "남은 간식 2개마다 1점 (최대 6점)", 1, 6),
    "mix": ("골고루 언덕", "무리 종류마다 1점 (최대 5점)", 1, 5),
    "crowd": ("북적북적", "6마리를 넘는 개마다 2점 (최대 8점)", 2, 8),
}


def cost(s):
    return [s.count(c) for c in "bpj"]


def trick(s):
    return tuple(int(x) if x.isdigit() else x for x in s.split())


def load(block, world):
    out = {}
    for line in block.strip().splitlines():
        id, name, group, size, price, stats, t, look, fact = line.split("|")
        t = trick(t)
        ear, coat, second, pattern, extra = look.split(",")
        out[id] = {
            "id": id, "name": name, "group": group, "size": int(size), "cost": cost(price),
            "stats": [int(c) for c in stats], "trick": t, "text": text(t), "short": short(t), "worth": worth(t),
            "points": max(0, round(len(price) * 1.2 - worth(t) * 0.8)), "walks": t[0] in WALK,
            "look": [ear, coat, second, pattern, extra], "fact": fact, "world": world,
        }
    return out


DOGS = {**load(BASE, False), **load(WORLD, True)}
TOYS = {k: {"id": k, "name": n, "toy": True, "cost": cost(c), "trick": t, "text": text(t), "short": short(t), "worth": worth(t),
            "points": 1, "walks": False} for k, (n, c, t) in TOYS.items()}
CARDS = {**DOGS, **TOYS}
