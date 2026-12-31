> **SUPERSEDED / HISTORICAL.** Содержимое ниже сохранено для истории и не является действующим набором требований. Использовать единый текущий документ: [POISON_RIVER_MASTER_CURRENT_2026-12-31.md](docs/POISON_RIVER_MASTER_CURRENT_2026-12-31.md). При любом расхождении текущий мастер-документ имеет приоритет.

> **ПОСЛЕДНЯЯ ПОПРАВКА ПОЛЬЗОВАТЕЛЯ — 31.12.2026 (ИМЕЕТ ПРИОРИТЕТ НАД НИЖЕСТОЯЩИМИ СТАРЫМИ ФОРМУЛИРОВКАМИ)**  
> Канонический список: [POISON_RIVER_USER_CORRECTIONS_2026-12-31.md](POISON_RIVER_USER_CORRECTIONS_2026-12-31.md).  
> Не требовать полного совпадения со всеми авторскими референсами и не проводить аудит 30 ракурсов. Сохранить утверждённую нынешнюю большую гору с водопадом и тоннелем под ней; большие горные массивы на дальнем фоне разрешены. Малый холм над тоннелем отменён; старые ошибочные горные профили не возвращать. Вода естественная сине-зелёная, жёлтая токсичная окраска запрещена. Доработать течение, отражения и фон. Деревянный мост принят. Центральная переправа — ровно четыре невысоких пластиковых химических куба зигзагом; исправить их размещение, внешний вид и прыжковую проходимость. Никаких подводных тоннелей и мелководных обходов. Токсичный урон уже работает, но HP HUD обязан показывать текущее динамическое здоровье, а не только 100%/0. Лес густой, деревья более реалистичные; примятая трава на тропах — случайными локальными пятнами, не сплошь. Сетчатый периметр должен иметь логичные подъезды/въезды T и CT. При конфликте применять последнее прямое указание пользователя; старые отчёты от 02.12 не являются актуальными требованиями.


# Poison River — same-run gameplay acceptance

A report is accepted only if one match proves on one exact build SHA:
- map ID is exactly `poison-river`;
- forest-floor routes are walkable on foot;
- A is a small 2–3m raised laboratory site, not a mountain;
- B is a near-ground-level terrorist server facility;
- the dry tunnel passes under a small earth berm;
- bridge, four-container toxic crossing and tunnel are traversable;
- all four sides of the chain-link perimeter and barbed wire are present;
- CT staging and T arrival story props are visible in the live scene;
- raw game log, first-person screenshot, overview screenshot and measured FPS/p95 frame time are referenced.

If bots are enabled for a later match acceptance, each must have a unique roster entry, successful navigation and a recorded route. Evidence from separate runs must not be combined.

Unit tests alone do not accept the map. A fresh Poison River 30-camera user report and actual mobile visual/performance validation remain required. Bots may remain off during map geometry work.
