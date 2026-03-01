// countryBackgrounds — маппинг страна → локальное фото для CountryHero
// Поддерживает: английские, русские названия, ISO-коды
// Все фото хранятся локально в /public/images/

// ─── Локальные пути ──────────────────────────────────────────────────────────

const RUSSIA   = '/images/россия.jpg'
const JAPAN    = '/images/япония.jpg'
const UAE      = '/images/оаэ.jpg'
const THAI     = '/images/таиланд.jpg'
const ID_C     = '/images/индонезия.jpg'
const DE       = '/images/германия.jpg'
const FR       = '/images/франция.jpg'
const IT       = '/images/италия.jpg'
const ES       = '/images/испания.jpg'
const TR       = '/images/турция.jpg'
const USA      = '/images/сша.jpg'
const UK       = '/images/великобритания.jpg'
const NL       = '/images/нидерланды.jpg'
const CZ       = '/images/чехия.jpg'
const AT       = '/images/австрия.jpg'
const CH       = '/images/швейцария.jpg'
const GR       = '/images/греция.jpg'
const PT       = '/images/португалия.jpg'
const HR       = '/images/хорватия.jpg'
const HU       = '/images/венгрия.jpg'
const PL       = '/images/польша.jpg'
const CN       = '/images/китай.jpg'
const KR       = '/images/корея.jpg'
const VN       = '/images/вьетнам.jpg'
const IN_C     = '/images/индия.jpg'
const SG       = '/images/сингапур.jpg'
const MY       = '/images/малайзия.jpg'
const MA       = '/images/марокко.jpg'
const EG       = '/images/египет.jpg'
const AR       = '/images/аргентина.jpg'
const BR       = '/images/бразилия.jpg'
const MX       = '/images/мексика.jpg'
const AU       = '/images/австралия.jpg'
const NZ       = '/images/новая-зеландия.jpg'
const CA       = '/images/канада.jpg'
const NO       = '/images/норвегия.jpg'
const SE       = '/images/швеция.jpg'
const DK       = '/images/дания.jpg'
const FI       = '/images/финляндия.jpg'
const IS       = '/images/исландия.jpg'
const IE       = '/images/ирландия.jpg'
const BE       = '/images/бельгия.jpg'
const GE_C     = '/images/грузия.jpg'
const AM       = '/images/армения.jpg'
const AZ       = '/images/азербайджан.jpg'
const KZ       = '/images/казахстан.jpg'
const UZ       = '/images/узбекистан.jpg'
const BY_C     = '/images/беларусь.jpg'
const UA       = '/images/украина.jpg'
const RO       = '/images/румыния.jpg'
const BG       = '/images/болгария.jpg'
const MV       = '/images/мальдивы.jpg'
const LK       = '/images/шри-ланка.jpg'
const NP       = '/images/непал.jpg'
const MN       = '/images/монголия.jpg'
const PH       = '/images/филиппины.jpg'
const ZA       = '/images/юар.jpg'
const KE       = '/images/кения.jpg'
const TZ       = '/images/танзания.jpg'
const PE       = '/images/перу.jpg'
const CO       = '/images/колумбия.jpg'
const CL       = '/images/чили.jpg'
const CU       = '/images/куба.jpg'
const DO_C     = '/images/доминикана.jpg'
const IL       = '/images/израиль.jpg'
const JO       = '/images/иордания.jpg'
const SA       = '/images/саудовская-аравия.jpg'
const QA       = '/images/катар.jpg'
const RS       = '/images/сербия.jpg'
const ME       = '/images/черногория.jpg'
// Группы (общее фото)
const SK       = CZ      // Словакия ~ Чехия
const SI       = AT      // Словения ~ Австрия
const EE       = SE      // Эстония ~ Швеция
const LV       = SE      // Латвия ~ Швеция
const LT       = SE      // Литва ~ Швеция
const MT       = GR      // Мальта ~ Греция
const CY       = GR      // Кипр ~ Греция
const KW       = UAE     // Кувейт ~ ОАЭ
const BH       = UAE     // Бахрейн ~ ОАЭ
const OM       = UAE     // Оман ~ ОАЭ
const DEFAULT  = '/images/default.jpg'

// ─── Маппинг страна → фото ───────────────────────────────────────────────────

const backgrounds: Record<string, string> = {
  // ── Россия ──
  'россия': RUSSIA, 'russia': RUSSIA, 'ru': RUSSIA, 'рф': RUSSIA,
  'российская федерация': RUSSIA, 'russian federation': RUSSIA,

  // ── Япония ──
  'япония': JAPAN, 'japan': JAPAN, 'jp': JAPAN,

  // ── ОАЭ ──
  'оаэ': UAE, 'uae': UAE, 'объединённые арабские эмираты': UAE,
  'united arab emirates': UAE, 'ae': UAE,

  // ── Таиланд ──
  'таиланд': THAI, 'thailand': THAI, 'th': THAI,

  // ── Индонезия ──
  'индонезия': ID_C, 'indonesia': ID_C, 'id': ID_C,

  // ── Германия ──
  'германия': DE, 'germany': DE, 'de': DE,

  // ── Франция ──
  'франция': FR, 'france': FR, 'fr': FR,

  // ── Италия ──
  'италия': IT, 'italy': IT, 'it': IT,

  // ── Испания ──
  'испания': ES, 'spain': ES, 'es': ES,

  // ── Турция ──
  'турция': TR, 'turkey': TR, 'türkiye': TR, 'tr': TR,

  // ── США ──
  'сша': USA, 'usa': USA, 'us': USA, 'united states': USA,
  'united states of america': USA, 'соединённые штаты': USA,

  // ── Великобритания ──
  'великобритания': UK, 'uk': UK, 'gb': UK, 'united kingdom': UK,
  'england': UK, 'англия': UK, 'britain': UK,

  // ── Нидерланды ──
  'нидерланды': NL, 'netherlands': NL, 'nl': NL, 'holland': NL, 'голландия': NL,

  // ── Чехия ──
  'чехия': CZ, 'czech republic': CZ, 'czechia': CZ, 'cz': CZ,

  // ── Австрия ──
  'австрия': AT, 'austria': AT, 'at': AT,

  // ── Швейцария ──
  'швейцария': CH, 'switzerland': CH, 'ch': CH, 'suisse': CH,

  // ── Греция ──
  'греция': GR, 'greece': GR, 'gr': GR,

  // ── Португалия ──
  'португалия': PT, 'portugal': PT, 'pt': PT,

  // ── Хорватия ──
  'хорватия': HR, 'croatia': HR, 'hr': HR,

  // ── Венгрия ──
  'венгрия': HU, 'hungary': HU, 'hu': HU,

  // ── Польша ──
  'польша': PL, 'poland': PL, 'pl': PL,

  // ── Китай ──
  'китай': CN, 'china': CN, 'cn': CN,

  // ── Южная Корея ──
  'южная корея': KR, 'south korea': KR, 'korea': KR, 'kr': KR,

  // ── Вьетнам ──
  'вьетнам': VN, 'vietnam': VN, 'vn': VN,

  // ── Индия ──
  'индия': IN_C, 'india': IN_C, 'in': IN_C,

  // ── Сингапур ──
  'сингапур': SG, 'singapore': SG, 'sg': SG,

  // ── Малайзия ──
  'малайзия': MY, 'malaysia': MY, 'my': MY,

  // ── Марокко ──
  'марокко': MA, 'morocco': MA, 'ma': MA,

  // ── Египет ──
  'египет': EG, 'egypt': EG, 'eg': EG,

  // ── Аргентина ──
  'аргентина': AR, 'argentina': AR, 'ar': AR,

  // ── Бразилия ──
  'бразилия': BR, 'brazil': BR, 'br': BR,

  // ── Мексика ──
  'мексика': MX, 'mexico': MX, 'mx': MX,

  // ── Австралия ──
  'австралия': AU, 'australia': AU, 'au': AU,

  // ── Новая Зеландия ──
  'новая зеландия': NZ, 'new zealand': NZ, 'nz': NZ,

  // ── Канада ──
  'канада': CA, 'canada': CA, 'ca': CA,

  // ── Норвегия ──
  'норвегия': NO, 'norway': NO, 'no': NO,

  // ── Швеция ──
  'швеция': SE, 'sweden': SE, 'se': SE,

  // ── Дания ──
  'дания': DK, 'denmark': DK, 'dk': DK,

  // ── Финляндия ──
  'финляндия': FI, 'finland': FI, 'fi': FI,

  // ── Исландия ──
  'исландия': IS, 'iceland': IS, 'is': IS,

  // ── Ирландия ──
  'ирландия': IE, 'ireland': IE, 'ie': IE,

  // ── Бельгия ──
  'бельгия': BE, 'belgium': BE, 'be': BE,

  // ── Грузия ──
  'грузия': GE_C, 'georgia': GE_C, 'ge': GE_C,

  // ── Армения ──
  'армения': AM, 'armenia': AM, 'am': AM,

  // ── Азербайджан ──
  'азербайджан': AZ, 'azerbaijan': AZ, 'az': AZ,

  // ── Казахстан ──
  'казахстан': KZ, 'kazakhstan': KZ, 'kz': KZ,

  // ── Узбекистан ──
  'узбекистан': UZ, 'uzbekistan': UZ, 'uz': UZ,

  // ── Беларусь ──
  'беларусь': BY_C, 'belarus': BY_C, 'by': BY_C, 'белоруссия': BY_C,

  // ── Украина ──
  'украина': UA, 'ukraine': UA, 'ua': UA,

  // ── Румыния ──
  'румыния': RO, 'romania': RO, 'ro': RO,

  // ── Болгария ──
  'болгария': BG, 'bulgaria': BG, 'bg': BG,

  // ── Словакия ──
  'словакия': SK, 'slovakia': SK, 'sk': SK,

  // ── Словения ──
  'словения': SI, 'slovenia': SI, 'si': SI,

  // ── Черногория ──
  'черногория': ME, 'montenegro': ME, 'me': ME,

  // ── Сербия ──
  'сербия': RS, 'serbia': RS, 'rs': RS,

  // ── Эстония / Латвия / Литва ──
  'эстония': EE, 'estonia': EE, 'ee': EE,
  'латвия': LV, 'latvia': LV, 'lv': LV,
  'литва': LT, 'lithuania': LT, 'lt': LT,

  // ── Мальта / Кипр ──
  'мальта': MT, 'malta': MT, 'mt': MT,
  'кипр': CY, 'cyprus': CY, 'cy': CY,

  // ── Израиль ──
  'израиль': IL, 'israel': IL, 'il': IL,

  // ── Иордания ──
  'иордания': JO, 'jordan': JO, 'jo': JO,

  // ── Саудовская Аравия / Катар / Кувейт / Бахрейн / Оман ──
  'саудовская аравия': SA, 'saudi arabia': SA, 'sa': SA,
  'катар': QA, 'qatar': QA, 'qa': QA,
  'кувейт': KW, 'kuwait': KW, 'kw': KW,
  'бахрейн': BH, 'bahrain': BH, 'bh': BH,
  'оман': OM, 'oman': OM, 'om': OM,

  // ── Мальдивы ──
  'мальдивы': MV, 'maldives': MV, 'mv': MV,

  // ── Шри-Ланка ──
  'шри-ланка': LK, 'sri lanka': LK, 'lk': LK,

  // ── Непал ──
  'непал': NP, 'nepal': NP, 'np': NP,

  // ── Монголия ──
  'монголия': MN, 'mongolia': MN, 'mn': MN,

  // ── Филиппины ──
  'филиппины': PH, 'philippines': PH, 'ph': PH,

  // ── ЮАР ──
  'юар': ZA, 'south africa': ZA, 'za': ZA, 'южная африка': ZA,

  // ── Кения ──
  'кения': KE, 'kenya': KE, 'ke': KE,

  // ── Танзания / Занзибар ──
  'танзания': TZ, 'tanzania': TZ, 'tz': TZ, 'занзибар': TZ, 'zanzibar': TZ,

  // ── Перу ──
  'перу': PE, 'peru': PE, 'pe': PE,

  // ── Колумбия ──
  'колумбия': CO, 'colombia': CO, 'co': CO,

  // ── Чили ──
  'чили': CL, 'chile': CL, 'cl': CL,

  // ── Куба ──
  'куба': CU, 'cuba': CU, 'cu': CU,

  // ── Доминиканская Республика ──
  'доминиканская республика': DO_C, 'dominican republic': DO_C, 'do': DO_C,
}

// ─── Города → фон (фолбэк если поле country не заполнено) ───────────────────

const cityToBackground: Array<{ keywords: string[]; bg: string }> = [
  // Россия
  { keywords: [
      'москва', 'moscow', 'санкт-петербург', 'saint petersburg', 'петербург', 'спб',
      'сочи', 'sochi', 'казань', 'kazan', 'екатеринбург', 'yekaterinburg',
      'нижний', 'новосибирск', 'novosibirsk', 'красноярск', 'krasnoyarsk',
      'владивосток', 'vladivostok', 'краснодар', 'krasnodar', 'ростов', 'rostov',
      'уфа', 'ufa', 'пермь', 'perm', 'омск', 'omsk', 'самара', 'samara',
      'тюмень', 'tyumen', 'челябинск', 'chelyabinsk', 'воронеж', 'voronezh',
      'саратов', 'saratov', 'барнаул', 'barnaul', 'иркутск', 'irkutsk',
      'хабаровск', 'khabarovsk', 'ярославль', 'yaroslavl', 'волгоград', 'volgograd',
      'тула', 'tula', 'рязань', 'ryazan', 'киров', 'kirov', 'чебоксары',
      'калининград', 'kaliningrad', 'сургут', 'surgut', 'тагил',
    ], bg: RUSSIA },

  // Япония
  { keywords: ['токио', 'tokyo', 'осака', 'osaka', 'киото', 'kyoto', 'саппоро', 'sapporo', 'нагоя', 'nagoya'], bg: JAPAN },

  // ОАЭ
  { keywords: ['дубай', 'dubai', 'абу-даби', 'abu dhabi', 'абу даби', 'шарджа', 'sharjah'], bg: UAE },

  // Таиланд
  { keywords: ['бангкок', 'bangkok', 'пхукет', 'phuket', 'паттайя', 'pattaya', 'чиангмай', 'chiang mai', 'краби', 'krabi'], bg: THAI },

  // Индонезия / Бали
  { keywords: ['бали', 'bali', 'джакарта', 'jakarta', 'ломбок', 'lombok', 'сурабая', 'surabaya'], bg: ID_C },

  // Германия
  { keywords: ['берлин', 'berlin', 'мюнхен', 'munich', 'гамбург', 'hamburg', 'франкфурт', 'frankfurt', 'кёльн', 'cologne', 'дрезден', 'dresden'], bg: DE },

  // Франция
  { keywords: ['париж', 'paris', 'марсель', 'marseille', 'лион', 'lyon', 'ницца', 'nice', 'бордо', 'bordeaux', 'канны', 'cannes'], bg: FR },

  // Италия
  { keywords: ['рим', 'rome', 'roma', 'милан', 'milan', 'венеция', 'venice', 'флоренция', 'florence', 'неаполь', 'naples', 'турин', 'turin', 'болонья', 'bologna', 'верона', 'verona', 'амальфи', 'amalfi', 'сицилия', 'sicily'], bg: IT },

  // Испания
  { keywords: ['барселона', 'barcelona', 'мадрид', 'madrid', 'севилья', 'seville', 'валенсия', 'valencia', 'малага', 'malaga', 'ибица', 'ibiza', 'майорка', 'mallorca', 'гранада', 'granada', 'тенерифе', 'tenerife'], bg: ES },

  // Турция
  { keywords: ['стамбул', 'istanbul', 'анталья', 'antalya', 'анкара', 'ankara', 'бодрум', 'bodrum', 'каппадокия', 'cappadocia', 'измир', 'izmir', 'фетхие', 'fethiye', 'мармарис', 'marmaris'], bg: TR },

  // США
  { keywords: ['нью-йорк', 'new york', 'лос-анджелес', 'los angeles', 'майами', 'miami', 'лас-вегас', 'las vegas', 'чикаго', 'chicago', 'сан-франциско', 'san francisco', 'гавайи', 'hawaii', 'бостон', 'boston', 'вашингтон', 'washington'], bg: USA },

  // Великобритания
  { keywords: ['лондон', 'london', 'манчестер', 'manchester', 'эдинбург', 'edinburgh', 'ливерпуль', 'liverpool', 'оксфорд', 'oxford', 'бристоль', 'bristol'], bg: UK },

  // Нидерланды
  { keywords: ['амстердам', 'amsterdam', 'роттердам', 'rotterdam', 'гаага', 'the hague', 'утрехт', 'utrecht'], bg: NL },

  // Чехия
  { keywords: ['прага', 'prague', 'брно', 'brno', 'карловы вары', 'karlovy vary'], bg: CZ },

  // Австрия
  { keywords: ['вена', 'vienna', 'wien', 'зальцбург', 'salzburg', 'инсбрук', 'innsbruck'], bg: AT },

  // Швейцария
  { keywords: ['цюрих', 'zurich', 'женева', 'geneva', 'берн', 'bern', 'люцерн', 'lucerne', 'интерлакен', 'interlaken'], bg: CH },

  // Греция
  { keywords: ['афины', 'athens', 'салоники', 'thessaloniki', 'санторини', 'santorini', 'миконос', 'mykonos', 'крит', 'crete', 'родос', 'rhodes'], bg: GR },

  // Португалия
  { keywords: ['лиссабон', 'lisbon', 'lisboa', 'порто', 'porto', 'алгарве', 'algarve', 'мадейра', 'madeira'], bg: PT },

  // Хорватия / Черногория
  { keywords: ['дубровник', 'dubrovnik', 'загреб', 'zagreb', 'сплит', 'split', 'котор', 'kotor', 'будва', 'budva'], bg: HR },

  // Венгрия
  { keywords: ['будапешт', 'budapest'], bg: HU },

  // Польша
  { keywords: ['краков', 'krakow', 'варшава', 'warsaw', 'гданьск', 'gdansk', 'вроцлав', 'wroclaw'], bg: PL },

  // Китай
  { keywords: ['пекин', 'beijing', 'шанхай', 'shanghai', 'гонконг', 'hong kong', 'гуанчжоу', 'guangzhou', 'сиань', 'xian', 'чэнду', 'chengdu'], bg: CN },

  // Южная Корея
  { keywords: ['сеул', 'seoul', 'пусан', 'busan', 'чеджу', 'jeju'], bg: KR },

  // Вьетнам
  { keywords: ['ханой', 'hanoi', 'хошимин', 'ho chi minh', 'сайгон', 'saigon', 'дананг', 'da nang', 'хойан', 'hoi an', 'нячанг', 'nha trang', 'фукуок', 'phu quoc'], bg: VN },

  // Индия
  { keywords: ['мумбай', 'mumbai', 'дели', 'delhi', 'гоа', 'goa', 'бангалор', 'bangalore', 'агра', 'agra', 'джайпур', 'jaipur', 'колката', 'kolkata'], bg: IN_C },

  // Сингапур
  { keywords: ['сингапур', 'singapore'], bg: SG },

  // Малайзия
  { keywords: ['куала-лумпур', 'kuala lumpur', 'пенанг', 'penang', 'лангкави', 'langkawi'], bg: MY },

  // Марокко
  { keywords: ['марракеш', 'marrakech', 'марракш', 'касабланка', 'casablanca', 'фес', 'fez', 'агадир', 'agadir'], bg: MA },

  // Египет
  { keywords: ['каир', 'cairo', 'шарм', 'sharm', 'хургада', 'hurghada', 'луксор', 'luxor'], bg: EG },

  // Аргентина
  { keywords: ['буэнос-айрес', 'buenos aires', 'патагония', 'patagonia', 'мендоса', 'mendoza'], bg: AR },

  // Бразилия
  { keywords: ['рио', 'rio', 'сан-паулу', 'sao paulo', 'сальвадор', 'salvador', 'манаус', 'manaus'], bg: BR },

  // Мексика
  { keywords: ['мехико', 'mexico city', 'канкун', 'cancun', 'гвадалахара', 'guadalajara', 'плая дель кармен', 'playa del carmen', 'оахака', 'oaxaca'], bg: MX },

  // Австралия
  { keywords: ['сидней', 'sydney', 'мельбурн', 'melbourne', 'брисбен', 'brisbane', 'голд кост', 'gold coast', 'перт', 'perth', 'кернс', 'cairns'], bg: AU },

  // Новая Зеландия
  { keywords: ['окленд', 'auckland', 'квинстаун', 'queenstown', 'веллингтон', 'wellington'], bg: NZ },

  // Канада
  { keywords: ['торонто', 'toronto', 'ванкувер', 'vancouver', 'монреаль', 'montreal', 'калгари', 'calgary', 'квебек', 'quebec'], bg: CA },

  // Норвегия
  { keywords: ['осло', 'oslo', 'берген', 'bergen', 'фьорд', 'fjord', 'тромсё', 'tromso'], bg: NO },

  // Швеция
  { keywords: ['стокгольм', 'stockholm', 'гётеборг', 'gothenburg', 'мальмё', 'malmo'], bg: SE },

  // Дания
  { keywords: ['копенгаген', 'copenhagen'], bg: DK },

  // Исландия
  { keywords: ['рейкьявик', 'reykjavik'], bg: IS },

  // Ирландия
  { keywords: ['дублин', 'dublin', 'корк', 'cork', 'голуэй', 'galway'], bg: IE },

  // Грузия
  { keywords: ['тбилиси', 'tbilisi', 'батуми', 'batumi', 'кутаиси', 'kutaisi'], bg: GE_C },

  // Армения
  { keywords: ['ереван', 'yerevan'], bg: AM },

  // Азербайджан
  { keywords: ['баку', 'baku'], bg: AZ },

  // Казахстан
  { keywords: ['алматы', 'almaty', 'астана', 'astana', 'нур-султан', 'nur-sultan'], bg: KZ },

  // Узбекистан
  { keywords: ['ташкент', 'tashkent', 'самарканд', 'samarkand', 'бухара', 'bukhara'], bg: UZ },

  // Украина
  { keywords: ['киев', 'kyiv', 'kiev', 'львов', 'lviv', 'одесса', 'odessa'], bg: UA },

  // Беларусь
  { keywords: ['минск', 'minsk'], bg: BY_C },

  // Румыния
  { keywords: ['бухарест', 'bucharest', 'клуж', 'cluj', 'брашов', 'brasov', 'трансильвания', 'transylvania'], bg: RO },

  // Болгария
  { keywords: ['софия', 'sofia', 'варна', 'varna', 'несебр', 'nessebar', 'пловдив', 'plovdiv'], bg: BG },

  // Сербия / Черногория
  { keywords: ['белград', 'belgrade', 'нови-сад', 'novi sad'], bg: RS },
  { keywords: ['котор', 'kotor', 'будва', 'budva', 'тиват', 'tivat'], bg: ME },

  // Мальдивы
  { keywords: ['мале', 'male', 'мальдив', 'maldiv'], bg: MV },

  // Шри-Ланка
  { keywords: ['коломбо', 'colombo', 'канди', 'kandy', 'галле', 'galle'], bg: LK },

  // Непал
  { keywords: ['катманду', 'kathmandu', 'покхара', 'pokhara', 'эверест', 'everest'], bg: NP },

  // ЮАР
  { keywords: ['кейптаун', 'cape town', 'йоханнесбург', 'johannesburg', 'дурбан', 'durban'], bg: ZA },

  // Кения / Танзания
  { keywords: ['найроби', 'nairobi', 'момбаса', 'mombasa', 'занзибар', 'zanzibar', 'килиманджаро', 'kilimanjaro', 'дар-эс-салам', 'dar es salaam'], bg: TZ },

  // Перу
  { keywords: ['лима', 'lima', 'мачу-пикчу', 'machu picchu', 'куско', 'cusco'], bg: PE },

  // Колумбия
  { keywords: ['богота', 'bogota', 'медельин', 'medellin', 'картахена', 'cartagena'], bg: CO },

  // Чили
  { keywords: ['сантьяго', 'santiago', 'вальпараисо', 'valparaiso'], bg: CL },

  // Куба
  { keywords: ['гавана', 'havana', 'варадеро', 'varadero'], bg: CU },

  // Доминикана
  { keywords: ['пунта-кана', 'punta cana', 'санто-доминго', 'santo domingo'], bg: DO_C },

  // Израиль
  { keywords: ['тель-авив', 'tel aviv', 'иерусалим', 'jerusalem', 'эйлат', 'eilat'], bg: IL },

  // Иордания
  { keywords: ['амман', 'amman', 'петра', 'petra', 'акаба', 'aqaba'], bg: JO },

  // Саудовская Аравия
  { keywords: ['эр-рияд', 'riyadh', 'джидда', 'jeddah', 'мекка', 'mecca'], bg: SA },

  // Катар
  { keywords: ['доха', 'doha'], bg: QA },

  // Монголия
  { keywords: ['улан-батор', 'ulaanbaatar'], bg: MN },

  // Филиппины
  { keywords: ['манила', 'manila', 'себу', 'cebu', 'боракай', 'boracay', 'палаван', 'palawan'], bg: PH },

  // Бельгия
  { keywords: ['брюссель', 'brussels', 'брюгге', 'bruges', 'гент', 'ghent', 'антверпен', 'antwerp'], bg: BE },
]

// ─── Основная функция ─────────────────────────────────────────────────────────

export function getCountryBackground(country?: string | null, city?: string | null): string {
  // 1. По стране
  if (country) {
    const key = country.trim().toLowerCase()
    if (backgrounds[key]) return backgrounds[key]
  }

  // 2. По городу (если страна не найдена или не указана)
  if (city) {
    const c = city.trim().toLowerCase()
    for (const { keywords, bg } of cityToBackground) {
      if (keywords.some((kw) => c.includes(kw))) return bg
    }
  }

  return DEFAULT
}
