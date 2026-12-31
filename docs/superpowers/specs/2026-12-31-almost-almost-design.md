# Almost Almost: návrh hry

Stav: čeká na schválení. Texty ve hře jsou anglicky, tento dokument česky.

Značka **[návrh]** znamená moje rozhodnutí, které jde změnit. Vše bez značky je ze zadání.

## 1. Záměr

Webová hra pro radost, pro dospělé, kteří si chtějí zahrát strategii s černým humorem. Princip je stejný jako u Luck be a Landlord: točíš automat, po každém spinu si přidáš symbol, symboly na sebe reagují a ty musíš stihnout splátku. Vlastní jsou symboly, texty, grafika i název.

**Cíle**

- Hra běží na https://game.opikula.dev na počítači i v telefonu, bez instalace.
- Partie trvá zhruba 15 až 25 minut.
- Devět stylů hry, které dokážou vyhrát (viz kapitola 5).
- Propracovanost na úrovni předlohy: hodně symbolů, které na sebe reagují, a vyladěný pocit ze hry (viz kapitola 9).
- Hráč vždy zjistí, proč symbol zaplatil tolik, kolik zaplatil.

**Není cílem:** multiplayer, účty, online žebříček, platby za skutečné peníze, reklamy, mody, překlady, `.exe`.

**Čemu se vyhnout**

- Kopírování grafiky, textů a názvů z Luck be a Landlord. Přebírá se jen princip.
- Skutečné značky. Papírky a lahev s plynem mají vlastní vzhled bez loga.
- Set otrok + bavlník + bič. Ve hře není.

## 2. Zvolená cesta

| Možnost | Výhoda | Nevýhoda |
|---|---|---|
| **Web (zvoleno)** | Stačí odkaz, snadné testování | Zvuk až po prvním kliknutí |
| Godot | Rovnou `.exe` | Instalace, hráči musí stahovat |
| Mod do originálu | Nejrychlejší | Není to vlastní hra |

**Technika [návrh]:** TypeScript, Vite a Vitest, stejně jako u Pokeru. Bez frameworku. Plocha automatu je canvas, menu a texty jsou HTML. Pravidla jsou oddělená od vykreslování, takže je jde testovat bez prohlížeče.

## 3. Průběh hry

1. Upozornění 18+ (potvrzuje se jednou), pak hlavní menu.
2. Úvodní zpráva od věřitele.
3. **SPIN**: symboly z balíčku náhodně padnou na plochu a vyplatí se.
4. Nabídka 3 symbolů: vyber jeden, přetoč nabídku, nebo zmáčkni Skip.
5. Po posledním spinu kola platíš splátku. Když nemáš dost, partie končí.
6. Po zaplacení dostaneš nabídku symbolů Uncommon a lepších, pak výběr 1 ze 3 perků.
7. Po 12. splátce je výhra. Dá se pokračovat v Endless.

**Příběh [návrh]:** dlužíš peníze lichváři jménem **Uncle Rudy**. Píše ti SMS, které jsou čím dál méně milé. Splátka se jmenuje *debt*.

### Plocha a balíček

- 5 sloupců × 4 řady, tedy 20 políček.
- Sousedí všech 8 políček okolo, i šikmo. Okraje se nepropojují.
- Balíček do 20 symbolů padne celý a zbytek plochy je prázdný. Z většího padne náhodných 20.
- **Start [návrh]:** 1 coin a symboly Pocket Change, Weed Nug, Grinder, Civilian, Pizza Slice.

### Splátky (vyladěno simulátorem)

| Splátka | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Částka | 25 | 50 | 110 | 200 | 350 | 580 | 950 | 1400 | 1900 | 2350 | 2800 | 3200 |
| Spinů | 5 | 5 | 6 | 6 | 7 | 7 | 8 | 8 | 9 | 9 | 10 | 10 |

Celkem 90 spinů. Peníze nad splátku ti zůstávají. V Endless je každá další splátka o 25 % vyšší a máš na ni 10 spinů.

Za každou zaplacenou splátku dostaneš 1 reroll (přetočení nabídky) a 1 removal (odstranění symbolu z balíčku přes inventář).

### Šance na raritu v nabídce [návrh]

| Zaplaceno | Common | Uncommon | Rare | Epic |
|---|---|---|---|---|
| 0 | 90 % | 10 % | 0 % | 0 % |
| 1 | 79 % | 19 % | 2 % | 0 % |
| 2 | 72 % | 24 % | 3,5 % | 0,5 % |
| 3 | 67 % | 27 % | 5 % | 1 % |
| 4 | 61 % | 30 % | 7 % | 2 % |
| 5 | 55 % | 33 % | 9 % | 3 % |
| 6 a víc | 50 % | 35 % | 11 % | 4 % |

Nabídka po splátce používá stejný poměr bez Common. V jedné nabídce nejsou dva stejné symboly.

## 4. Pořadí vyhodnocení

Pevné pro každý spin. Uvnitř kroku se jde po řadách zleva nahoře.

1. **Aim.** Nejdřív se Mirror změní na kopii souseda (nikdy ne jiného Mirroru; bez souseda zůstane sám sebou). Potom se zbraně zatočí a ukážou směr.
2. **Craft.** Nejdřív se balí jointy, potom vzniká Space Cake a nakonec se drtí weed. Čerstvě namletý Ground Flower se proto dá zabalit až příští spin. Každý symbol se účastní jen jednoho craftění za spin. Party Granny, Werewolf a vypraný Cash Stack vznikají také tady.
3. **Destroy.** Jen násilí. Kdo byl zničen dřív, už nezasáhne. Pořadí:
   - zbraně: Shotgun, Revolver, Golden Revolver, Chainsaw,
   - vraždy a oběti: Hitman, Street Surgeon, Altar,
   - výbuchy a prokletí: Molotov, Devil, Cursed Doll,
   - proměny mrtvol: Defibrillator, Necromancer.
4. **Bonus.** Sčítají se pevné bonusy. Kdo má bonus za sousedy, ten je jen použije.
5. **Multiply.** Násobiče se násobí mezi sebou (×3 a ×2 dá ×6).
6. **Payout.** Symbol vyplatí `(základ + trvalý růst + bonusy) × násobiče`. Odměny za zničení se přičítají zvlášť a nenásobí se. Voodoo Doll se počítá poslední. Nakonec uklízí Gravedigger, takže těla předtím stihnou použít ostatní.
7. **Aftermath.** Jointy se vrátí na Ground Flower, Laughing Gas ubyde jedno padnutí, Suspicious Package se může proměnit, přidají se nové symboly.

**Použití není spotřeba.** Symbol, který dostane bonus za souseda, ho nikdy nezničí ani nezmění. Zůstane v balíčku a příště funguje znovu. Ani sám sebe žádný symbol nespotřebuje. Symboly mizí jen násilím (krok 3), úklidem Gravediggera a vypršením Laughing Gas. Proměny (Grinder, Cake Mix, Granny a podobné) zůstávají.

**Ničení**

- Zničený symbol zmizí z balíčku a nevyplatí svůj základ.
- Když ničí zbraň (Shotgun, Revolver, Golden Revolver, Chainsaw), zůstane na místě Blood Stain. Po živé oběti je místo ní s šancí 30 % Corpse. Stopa platí hned ve stejném spinu.
- Když ničí něco jiného, políčko zůstane prázdné.
- *Indestructible* symboly nejde zničit. Stejně chráněné jsou symboly vedle Brick Wall a živé symboly vedle Bulletproof Vest a Lawyer.
- Zničení Jointu zničí i jeho Ground Flower.
- Arms Dealer vybírá takto: Rusty Knife, Scalpel, Crossbow a Sniper Rifle směr s nejvyšším součtem základů zasažených symbolů, Shotgun stranu, kde po výstřelu dostane bonus nejvíc symbolů, Chainsaw linii s nejvíc živými.

**Laughing Gas** je jediný dočasný symbol. Počítá jen spiny, ve kterých opravdu padl na plochu [návrh]. Jinak by u velkého balíčku zmizel bez užitku.

## 5. Symboly

Štítky: **L** živý, **D** droga, **W** zbraň, **O** okultní, **T(n)** dočasný na n padnutí, **I** nezničitelný.
Sloupec *Zdroj*: Z = ze zadání, N = nový nápad.

### Common (29)

| Symbol | Coins | Štítky | Efekt | Zdroj |
|---|---|---|---|---|
| Pocket Change | 1 | | Bez efektu. | N |
| Weed Nug | 1 | D | Surovina. | Z |
| Grinder | 1 | | Změní 1 sousední Weed Nug natrvalo na Ground Flower. | Z |
| Rolling Papers | 1 | | Změní 1 sousední Ground Flower na Joint, jen pro tento spin. | Z |
| Lighter | 1 | | Sousední Joint má ×2. | N |
| Pizza Slice | 1 | | Dává bonus Stonerovi a Raccoonovi. | N |
| Stoner | 1 | L | +3 za každou sousední Pizza Slice, +1 za každý sousední Weed Nug, Ground Flower a Joint, +6 za Space Cake. | N |
| Civilian | 1 | L | Bez efektu. Ideální oběť. | Z |
| Junkie | 0 | L | Dá trojnásobek základu nejcennější sousední drogy. | Z |
| Party Pill | 1 | D | Šance 25 %, že dá o 4 víc. | N |
| Rat | 1 | L | Šance 10 %, že přidá další Rat. | Z |
| Cultist | 1 | L, O | +1 za každého dalšího Cultista na ploše. | Z |
| Rusty Knife | 1 | W | Ukáže jedním z 8 směrů. Políčko, na které míří, má ×3. Míří-li na živý symbol, má šanci 25 % přidat Blood Stain. | Z |
| Energy Drink | 1 | | Sousední živé symboly +2. | N |
| Black Candle | 1 | O | Sousední Altar, Cultist a Cursed Doll mají ×2. | N |
| Brick Wall | 1 | I | Sousední symboly nejde zničit. | Z |
| Scratch Card | 0 | | Šance 20 %, že dá 10. | N |
| Gambler | 0 | L | Každé padnutí si uloží 3 coiny. Vyplatí je, až když ho něco zničí. | N |
| Cake Mix | 1 | | Vedle Ground Flower se natrvalo změní na Space Cake. Ground Flower zůstane. | N |
| Fake Cash | 2 | | Vedle Copa nic nedá. | N |
| Snitch | 2 | L | Sousední Dealer a Kingpin nic nevyplatí. Když je zničen, dá 12. | N |
| Black Cat | 1 | L, O | Šance 13 %, že dá o 13 víc. | N |
| Tombstone | 1 | O, I | Při každém padnutí vedle Corpse trvale +1. | N |
| Raccoon | 1 | L | +3 za každý sousední Broken Junk a Pizza Slice. | N |
| Raver | 1 | L | +3, když je v řadě Boombox nebo Disco Ball. +2 za každou sousední Party Pill. | N |
| Pigeon | 1 | L | +3 v horní řadě. | N |
| Basement Dweller | 1 | L | +3 ve spodní řadě. | N |
| Creepy Twins | 1 | L | +5, když sousedí s dalšími Creepy Twins. | N |
| Gym Bro | 1 | L | Vedle Energy Drink trvale +1. | N |

### Uncommon (29)

| Symbol | Coins | Štítky | Efekt | Zdroj |
|---|---|---|---|---|
| Dealer | 1 | L | Za každou sousední drogu bonus podle rarity: Common +1, Uncommon +2, Rare +4, Epic +8. Ground Flower se počítá jako Uncommon, Joint jako Rare. | Z |
| Cop | 2 | L | +3 za každou sousední drogu a Fake Cash. Je-li vedle Dealer, vezme místo toho úplatek +8. | N |
| Magic Mushrooms | 0 | D | Dá náhodně 0 až 6. | N |
| Laughing Gas | 0 | T(3) | Všechny sousední symboly mají ×2. | Z |
| Boombox | 1 | | Všechny ostatní symboly v řadě +1. | N |
| Molotov | 0 | | Každé třetí padnutí zničí všechny sousední symboly, +8 za každý. Sám zůstane. | N |
| Altar | 1 | O | Obětuje všechny sousední živé symboly kromě Cultistů. Za každý trvale +3. | Z |
| Gravedigger | 1 | L | Po výplatě uklidí z plochy všechny Blood Stain (+3) a Corpse (+5). | Z |
| Pawnbroker | 1 | L | +5 za každý sousední Broken Junk. | N |
| Safe | 0 | I | Každé čtvrté padnutí dá 18. | Z |
| Revolver | 1 | W | Šance 1:6, že vystřelí: zničí náhodný živý symbol na ploše a dá 20. | N |
| Granny | 1 | L | Vedle jakékoli drogy se natrvalo změní na Party Granny. | N |
| Therapist | 1 | L | +2 za každý sousední živý symbol. | N |
| Loaded Dice | 0 | | Hodí 1 až 6 a tolik dá. +5 za každou jinou Loaded Dice na ploše se stejným číslem. | N |
| Kebab | 1 | | Náhodný sousední živý symbol má trvale +1. | N |
| Burglar | 1 | L | +10 za každý sousední Safe. | N |
| Washing Machine | 1 | | Vypere 1 sousední Fake Cash natrvalo na Cash Stack. | N |
| Mule | 1 | L | Každé čtvrté padnutí přidá náhodnou Common nebo Uncommon drogu. | N |
| Adrenaline Shot | 0 | | Náhodný sousední živý symbol má ×4. | N |
| Ouija Board | 1 | O | +3 za každé Corpse, Zombie a Ghost na ploše. Šance 10 %, že přidá Ghost. | N |
| Priest | 2 | L | +6 za každou sousední Cursed Doll, Zombie, Ghost, Werewolf a Devil. | N |
| Full Moon | 0 | O | Změní 1 náhodný Civilian na ploše natrvalo na Werewolf. | N |
| Crossbow | 1 | W | Ukáže jednou ze 4 šikmých cest. Všechny symboly tím směrem mají ×2. | N |
| Bulletproof Vest | 1 | | Sousední živé symboly nejde zničit. +4 za každé odvrácené zničení. | N |
| Dumpster | 0 | I | +2 za každý symbol zničený v tomto spinu. | N |
| Corner Boy | 2 | L | +8 v rohu plochy. | N |
| Introvert | 1 | L | +1 za každé prázdné sousední políčko. | N |
| Suspicious Package | 1 | | Při čtvrtém padnutí se natrvalo změní na náhodný Rare symbol. Když je zničen, Rare symbol také přidá. | N |
| Nosy Neighbour | 1 | L | +3 za každou sousední drogu. Šance 10 %, že přidá Cop. | N |

### Rare (20)

| Symbol | Coins | Štítky | Efekt | Zdroj |
|---|---|---|---|---|
| Glass Bong | 2 | | +3 za každý sousední Weed Nug, Ground Flower a Joint. | Z |
| Cocaine | 3 | D | Sousední živé symboly mají ×2. | Z |
| Heroin | 5 | D | Sousední živé symboly nic nevyplatí. Neplatí pro Dealera, Kingpina a Junkieho. | Z |
| Scalpel | 2 | W | Ukáže nahoru, dolů, doleva nebo doprava. Všechny symboly tím směrem až k okraji mají ×3. | Z |
| Shotgun | 2 | W | Míří doleva nebo doprava. Zničí první symbol v cestě, každý další za ním +5. Nezničitelný symbol výstřel zastaví. | Z |
| Cursed Doll | 10 | O | Šance 20 %, že změní náhodný sousední symbol na Broken Junk, nebo Blood Stain. | Z |
| Organ Cooler | 2 | | +6 za každé sousední Corpse a Kidney. | N |
| Cash Stack | 5 | | Bez efektu. | N |
| Tiny Slot Machine | 0 | | Vybere 3 náhodné symboly na ploše a dá součet jejich základů. Jsou-li všechny tři stejné, dá desetinásobek. | N |
| Four-Leaf Nug | 3 | D | Všechny procentní šance na ploše jsou dvojnásobné, i ty špatné. | N |
| Hitman | 3 | L | Zničí 1 náhodný sousední živý symbol, +12. Vždy zůstane Corpse. | N |
| Lawyer | 3 | L | Sousední živé symboly nejde zničit. +5 za každého sousedního Cop, Dealer, Hitman a Kingpin. | N |
| Defibrillator | 2 | | Oživí sousední Corpse na Civilian, +10 za každé. | N |
| Street Surgeon | 2 | L | Má-li vedle sebe Scalpel, změní 1 sousední živý symbol na Corpse a přidá Kidney. | N |
| Voodoo Doll | 1 | O | Vyplatí stejně jako nejlépe placený sousední živý symbol. | N |
| Arms Dealer | 2 | L | Sousední zbraně si místo náhody vyberou nejlepší směr. | N |
| Disco Ball | 1 | | Všechny živé symboly ve stejné řadě a sloupci +3. | N |
| Mirror | 1 | | Pro tento spin je kopií náhodného sousedního symbolu. | N |
| Armored Van | 1 | | Dá 60, když ho zničí zbraň nebo Molotov. | N |
| Loan Shark | 12 | L | Každé padnutí zvýší nejbližší splátku o 5. | N |

### Epic (9)

| Symbol | Coins | Štítky | Efekt | Zdroj |
|---|---|---|---|---|
| Chainsaw | 3 | W | Vybere celou svou řadu, nebo sloupec. Zničí v ní všechny živé symboly, +25 za každý. | Z |
| Necromancer | 2 | L, O | Změní sousední Corpse natrvalo na Zombie. | N |
| Kingpin | 4 | L | +2 za každou drogu na ploše. Všichni Dealeři mají ×2. | N |
| Devil | 13 | O | Každé padnutí zničí 1 náhodný jiný symbol na ploše. | N |
| Sniper Rifle | 3 | W | Ukáže jedním z 8 směrů. Nejvzdálenější symbol tím směrem má ×6. | N |
| Golden Revolver | 4 | W | Každé padnutí zničí náhodný živý symbol na ploše, +15 a trvale +1. | N |
| Cocaine Hippo | 6 | L | Při každém padnutí vedle drogy trvale +2. | N |
| Hydra Bong | 5 | | +2 za každý Weed Nug, Ground Flower a Joint na ploše. Všechny Jointy mají ×2. | N |
| Reaper | 3 | L, O, I | Za každý živý symbol zničený v tomto spinu dá +8 a trvale má +1. | N |

### Vznikají jen ve hře (11)

| Symbol | Coins | Štítky | Efekt | Zdroj |
|---|---|---|---|---|
| Ground Flower | 2 | D | Vzniká z Weed Nug. | Z |
| Joint | 5 | D | Trvá jen do konce spinu. | Z |
| Blood Stain | 0 | | +4 za každý sousední Altar a Cultista. | Z |
| Corpse | 0 | | Zabírá místo. | Z |
| Broken Junk | 0 | | Zabírá místo. | Z |
| Zombie | 4 | L | Vyrábí ho Necromancer. | N |
| Party Granny | 5 | L | Vzniká z Granny. | N |
| Space Cake | 6 | D | Vzniká z Cake Mix vedle Ground Flower. Sousední Stoner má +6. | N |
| Kidney | 8 | | Vyrábí ho Street Surgeon. Sousední Organ Cooler má +6. | N |
| Ghost | 4 | O, I | Přivolá ho Ouija Board. | N |
| Werewolf | 5 | L | +6 vedle jiného živého symbolu. | N |

### Nabídka drží s tvým balíčkem [návrh]

V nabídce je 87 symbolů, takže čistá náhoda by komba skoro nenabízela. Jeden symbol z nabídky má proto 40% šanci, že se vybere ze stylu, ze kterého už v balíčku něco máš. Rarita se přitom losuje normálně.

### Styly hry, které mají fungovat

- **Coffee Shop:** Weed Nug, Grinder, Rolling Papers, Lighter, Glass Bong, Hydra Bong, Stoner, Cake Mix.
- **Cartel:** Dealer, Kingpin, Cocaine, Heroin.
- **Slaughterhouse:** Chainsaw, Shotgun, Civilian, Rat, Gravedigger, Organ Cooler.
- **Sect:** Altar, Cultist, Blood Stain, Black Candle, Rat.
- **Sniper:** Rusty Knife, Scalpel, Crossbow a Sniper Rifle mířící na drahé symboly, Arms Dealer, Laughing Gas, Cash Stack.
- **Clinic:** Street Surgeon, Scalpel, Kidney, Organ Cooler, Defibrillator, Adrenaline Shot.
- **Haunted Flat:** Necromancer, Ouija Board, Ghost, Voodoo Doll, Full Moon, Tombstone.
- **Heist:** Safe, Burglar, Armored Van, Shotgun, Fake Cash, Washing Machine.
- **House Party:** Boombox, Disco Ball, Raver, Party Pill, Energy Drink, Gym Bro, Granny.

## 6. Perky (36) [návrh]

Pasivní, každý nejvýš jednou za partii, všechny mají stejnou šanci.

| Perk | Efekt |
|---|---|
| Stash Bag | Weed Nug +1. |
| Hemp Wraps | Joint +3. |
| Street Cred | Dealer dostane za každou sousední drogu o 1 víc. |
| Whetstone | Rusty Knife a Scalpel násobí ×4 místo ×3. |
| Extra Shells | Shotgun dává +10 místo +5. |
| Blood Pact | Altar roste o 4 místo 3. |
| Mop Bucket | Blood Stain dává +2. |
| Life Insurance | +3 za každý zničený živý symbol. |
| Nitrous Refill | Laughing Gas vydrží o 3 padnutí déle. |
| Police Scanner | Cop dostane za každou sousední drogu o 2 víc. |
| Loyalty Card | Skip dá 3 coiny. |
| Fake ID | Po splátce dostaneš o 2 rerolly víc. |
| Lucky Rolling Tray | Uncommon a vyšší padají v nabídce 1,3× častěji. |
| Second Opinion | Vybíráš ze 4 symbolů. |
| Crooked Accountant | Splátky jsou o 5 % nižší. |
| Minimalist | +5 za spin, když je na ploše aspoň 5 prázdných políček. |
| Overcrowded Flat | +8 za spin, když má balíček víc než 30 symbolů. |
| Emergency Fund | Jednou doplatí až 30 chybějících coinů, pak zmizí. |
| Cake Tin | Space Cake +4. |
| Getaway Car | Burglar dá za každý Safe o 5 víc. |
| Scope | Crossbow a Sniper Rifle mají násobič o 1 vyšší. |
| Hollow Points | Revolver střílí s šancí 1:3 místo 1:6. |
| Body Bags | Corpse dává 3. |
| Extra Plot | Gravedigger a Tombstone dají za každé Corpse o 4 víc. |
| Full House | +10 za spin, když je plocha plná. |
| Night Shift | Každý desátý spin vyplatí dvojnásobek. |
| Rabies | Rat, Raccoon a Black Cat +1. |
| Union Card | Civilian +2. |
| Group Therapy | +10 za spin, když je na ploše aspoň 10 živých symbolů. |
| Clean Slate | Ihned 3 removaly. |
| Recycling | Každý použitý removal dá 8 coinů. |
| Subwoofer | Boombox a Disco Ball dávají o 1 víc. |
| Blood Moon | Full Moon změní 2 Civiliany místo 1. |
| Money Counter | Cash Stack a Fake Cash +2. |
| Ritual Robes | Cultist +1. |
| Hazard Pay | Každá zbraň na ploše +2. |

## 7. Vzhled a ovládání

```
+--------------------------------------------------+
| (o) 31            DEBT 50 in 5 spins        2/12 |
|          +-----+-----+-----+-----+-----+         |
| [perky]  | weed| grnd|     | rat |     |         |
|          |     |deal | coke|     |knife|         |
|          |     |     | bong|     |  <- |         |
|          |pizza|     |     |altar|     |         |
|          +-----+-----+-----+-----+-----+         |
|                    [ SPIN ]     Options Inventory|
+--------------------------------------------------+
```

- **Pixel art:** vlastní sprity 16×16 s černým obrysem, společná paleta, zvětšené bez rozmazání. Jsou uložené v kódu jako textové mřížky.
- **Předlohy z fotek:** palice zelenofialová s oranžovými vlásky, červená kovová drtička, úzké černé balení papírků, kónický joint s filtrem, bílá lahev se zeleným uzávěrem a maskou.
- **Dealer:** plešatý, jizvy přes rozseknutý obličej, tmavé kruhy pod očima.
- **Barvy [návrh]:** tmavě fialové pozadí a neonově zelené prvky, aby se hra nepletla s oranžovým originálem.
- **Animace:** válce se roztočí, zbraně se otočí a ukážou směr, nad symboly vyskočí coiny. Rychlost 1×, 2×, nebo bez animací.
- **Vysvětlení výplaty:** ťuknutí na políčko po spinu ukáže rozpis, například `Weed Nug: 1 × 3 (Rusty Knife) = 3`.
- **Popisek symbolu** je v nabídce i v inventáři.
- **Ovládání:** myš i dotyk. Mezerník točí, klávesy 1 až 4 vybírají, S je Skip.
- **Telefon na výšku** funguje, plocha se přizpůsobí šířce.
- **Zvuk:** krátké retro efekty vytvořené v kódu, vypínač v Options.
- **Násilí** je kreslené a nadsazené, bez realistických detailů.

## 8. Ukládání

Partie se ukládá do prohlížeče (localStorage) po každém kroku včetně stavu náhody, takže obnovení stránky nezmění výsledek. Ukládá se i nastavení a statistiky: počet partií, výher a nejvyšší výplata za spin. Poškozený nebo starý save hra zahodí a nabídne novou partii.

## 9. Kvalita [návrh]

Hra nesmí působit jako prototyp. Hotová je, až platí všechno z tohoto seznamu.

- **Vlastní grafika pro všech 98 symbolů a 36 perků.** Každý se dá poznat i ve velikosti na telefonu.
- **Vlastní animace událostí:** výstřel, řezání pily, oběť na oltáři, proměna, sežrání, výbuch. Velká výplata zatřese plochou.
- **Coiny létají ze symbolů do počítadla** a zvuk stoupá s výší výplaty.
- **Zvuk pro každý typ události** a dvě krátké retro smyčky hudby, vše vytvořené v kódu.
- **Almanac:** sbírka objevených symbolů a perků s popisem a počtem použití.
- **Uncle Rudy** má pro každou splátku aspoň tři různé SMS, zvlášť pro těsné zaplacení, pohodlné zaplacení a prohru.
- **Rudy's Mood:** pět obtížností. Další se odemkne výhrou na předchozí. Každá přidá jedno ztížení: vyšší splátky, o spin méně, Blood Stain na startu, slabší rarity, žádné removaly za splátku.
- **Závěrečná obrazovka:** nejlepší spin, nejvýnosnější symbol, počet obětí.

**Etapy.** Každá skončí hratelnou verzí na webu:

1. Celá smyčka hry, startovní balíček, symboly ze zadání a prvních 12 perků.
2. Všechny ostatní symboly a perky, simulátor, vyvážení.
3. Animace, hudba, Almanac, obtížnosti.

## 10. Testy a vyvážení

- Každý symbol a perk má vlastní test. Zvlášť se testuje pořadí kroků z kapitoly 4.
- Simulátor odehraje partie bez grafiky dvěma boty. Cíl **[návrh]**: bot, který hledá komba, vyhraje 15 až 35 % partií, náhodný bot méně než 3 %.
- Každý z devíti stylů z kapitoly 5 musí v simulaci umět vyhrát.
- Čísla v tabulkách jsou výchozí a simulátor je může změnit. Efekty symbolů se bez souhlasu nemění.
- Před vydáním ruční průchod v prohlížeči na počítači a v rozměru telefonu.

## 11. Nasazení

- Veřejný repozitář `OpiKula2877/Almost-Almost`, větev `main`. GitHub Pages na bezplatném účtu veřejný repozitář vyžadují.
- Každý push do `main` spustí testy a build. Když projdou, hra se nasadí na GitHub Pages.
- Soubor `public/CNAME` obsahuje `game.opikula.dev`.
- **Krok pro vlastníka domény:** v Cloudflare přidat záznam CNAME, název `game`, cíl `opikula2877.github.io`. Záznam zatím neexistuje.

## 12. Co je na staviteli

Rozdělení souborů, přesná podoba spritů, texty SMS od Uncle Rudyho, zvuky, konkrétní pixelový font s volnou licencí a doladění čísel podle simulátoru.
