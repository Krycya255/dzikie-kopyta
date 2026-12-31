# Dzikie Kopyta 🐴

Rycerz, kowboj, samuraj i pirat z głębin walczą o punkty w otwartym świecie Dzikiego Zachodu. Do 8 graczy.

## [▶ ZAGRAJ](https://krycya255.github.io/dzikie-kopyta/)

Nic nie trzeba instalować. Wystarczy Chrome, Edge albo Firefox na komputerze.

## Jak zagrać z kolegami

1. Jedna osoba klika **Załóż pokój**, a potem **Kopiuj link dla kolegów** i wysyła link.
2. Koledzy otwierają link, wybierają klasę i klikają **Dołącz** (albo wpisują 5-znakowy kod pokoju).
3. Gospodarz ustawia zasady i klika **Zaczynamy**. Wolne miejsca zajmują boty. Można też dołączyć w trakcie meczu.

Gospodarz musi mieć grę otwartą przez cały czas. Gdy ją zamknie, pokój znika, ale mecz da się później wznowić.

**Ktoś nie może się połączyć?** Gracze łączą się ze sobą bezpośrednio, a niektóre sieci (szkolne, firmowe, komórkowe, VPN) to blokują. Pomaga wyłączenie VPN, inna sieć albo założenie pokoju przez kogoś innego.

## Zasady

Wygrywa, kto pierwszy uzbiera ustaloną liczbę punktów (domyślnie 2000).

- **Punkty** dają przesyłki między tablicami, wyzwania dla wszystkich (gonitwa, skarb, złota podkowa, list gończy), walka i popisy.
- **Monety** z mapy wydajesz w saloonie, barach, u kowala, w kasynie, zbrojowni, herbaciarni i u wiedźmy. Zatrzymaj się w kolorowym kręgu i wybierz towar.
- **HUS w rytm:** klikaj, gdy obręcz zaciśnie się na podkowie. Równa seria przyspiesza konia, klikanie na oślep ją psuje.

| Klasa | Broń | Umiejętność |
| --- | --- | --- |
| Rycerz | miecz, kopia | wir z mieczem o dużym zasięgu |
| Kowboj | dwa rewolwery, obrzyn | lasso |
| Samuraj | katana, długi łuk | wymuszony pojedynek na refleks; wygrana daje duże przyspieszenie |
| Pirat z głębin | kordelas, pistolet skałkowy | fala, na której pędzi szybciej i zmywa rywali |

## Sterowanie

Wszystko poza Esc i cyframi można zmienić w menu **Klawisze** albo w pauzie.

| Klawisz | Działanie |
| --- | --- |
| WSAD / strzałki | jazda |
| Spacja | skok; przytrzymana w zakręcie: drift, w powietrzu: szybowanie |
| F | HUS w rytm |
| C / prawy przycisk myszy | unik: ze skrętem przewrót, bez skrętu wślizg, w powietrzu salto |
| X / lewy przycisk myszy | atak |
| R | umiejętność klasy |
| G / kółko myszy | zmiana broni, a w sklepie towaru |
| E / Enter | użyj przedmiotu, a w sklepie kup |
| 1-4 | zakup w sklepie |
| Q / H | spójrz za siebie / klakson |
| M / Esc | dźwięk / pauza |

Działa też pad (opis w menu Klawisze).

## Zapis postępu

Monety, poziom, skiny, relikty, klawisze i niedokończony mecz zapisują się same w przeglądarce. Do meczu wracasz przyciskiem **Kontynuuj mecz**. W menu **Zapis gry** jest kod do zrobienia kopii albo przeniesienia postępu na inny komputer.

## Rozwijanie gry

Zwykły JavaScript, bez kompilacji. Aby uruchomić grę lokalnie, pobierz repozytorium i otwórz `index.html` (potrzebny jest internet, bo biblioteki ładują się z CDN).

| Plik | Co zawiera |
| --- | --- |
| `js/land.js` | mapa: lokacje, drogi, teren, pory dnia |
| `js/world.js` | budynki, dekoracje, sklepy i tablice w świecie |
| `js/classes.js` | klasy, broń, uniki, umiejętności, rytm HUS |
| `js/riders.js` | wygląd czterech klas i ich broni |
| `js/duel.js` | pojedynek samuraja |
| `js/rules.js` | punkty, sklepy, przesyłki, wyzwania |
| `js/events.js` | zdarzenia; na górze pliku jest opis, jak dodać nowe |
| `js/game.js` | fizyka, przedmioty, boty, przebieg i zapis meczu |
| `js/data.js` | skiny, relikty i zapis gracza |
| `js/keys.js` | klawisze |
| `js/horse.js`, `js/gfx.js`, `js/audio.js` | konie, efekty graficzne, dźwięk |
| `js/net.js` | połączenia między graczami (WebRTC przez PeerJS) |
| `js/ui.js`, `js/main.js` | menu, ekran gry, pokój, pętla gry |

**Test zdarzeń:** zaznacz w pokoju „Tryb testowy” i w trakcie meczu wciśnij T.

Po zmianach wyślij je na gałąź `main`. Strona gry zaktualizuje się sama po około minucie. Wszyscy gracze w pokoju muszą mieć tę samą wersję, więc po aktualizacji odświeżcie stronę.

Monety zdobywa się tylko w grze. Nie mają nic wspólnego z prawdziwymi pieniędzmi.

Biblioteki: [three.js](https://threejs.org) i [PeerJS](https://peerjs.com), obie na licencji MIT.
