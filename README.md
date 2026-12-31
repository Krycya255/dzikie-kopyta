# Dzikie Kopyta 🐴

Wyścigi koni na przeklętym Dzikim Zachodzie, do 8 graczy: walka, uniki, klasy, bossowie i chaotyczne zdarzenia.

## [▶ ZAGRAJ](https://krycya255.github.io/dzikie-kopyta/)

Nic nie trzeba instalować. Wystarczy Chrome, Edge albo Firefox na komputerze.

## Jak zagrać z kolegami

1. Jedna osoba klika **Załóż pokój**, a potem **Kopiuj link dla kolegów** i wysyła link.
2. Koledzy otwierają link i klikają **Dołącz** (albo wpisują 5-znakowy kod pokoju).
3. Gospodarz wybiera mapę i klika **Start wyścigu**. Wolne miejsca zajmują boty.

Gospodarz musi mieć grę otwartą przez cały czas. Gdy ją zamknie, pokój znika.

**Ktoś nie może się połączyć?** Gracze łączą się ze sobą bezpośrednio, a niektóre sieci (szkolne, firmowe, komórkowe, VPN) to blokują. Pomaga wyłączenie VPN, inna sieć albo założenie pokoju przez kogoś innego.

## Sterowanie

| Klawisz | Działanie |
| --- | --- |
| WSAD / strzałki | jazda |
| Spacja | skok; przytrzymana w zakręcie: drift, w powietrzu: szybowanie |
| C / prawy przycisk myszy | unik: ze skrętem przewrót, bez skrętu wślizg, w powietrzu salto |
| X / lewy przycisk myszy | atak |
| G / kółko myszy | zmiana broni: szabla, rewolwer, obrzyn |
| R | umiejętność klasy |
| F | HUS! Im szybciej klikasz, tym szybciej biegnie koń |
| E / Enter | użyj przedmiotu |
| Q / H | spójrz za siebie / klakson |
| M / Esc | dźwięk / pauza |

Działa też pad (opis w grze). Gaz wciśnięty tuż przed „GO!” daje lepszy start.

## Co jest w grze

- **Uniki.** Czerwony pierścień wokół konia zaciska się tuż przed trafieniem. Dobrze wymierzony unik chroni przed ciosem i daje turbo.
- **8 klas**, losowanych na starcie. Każda ma własną umiejętność i premię.
- **Pojedynki.** Czekaj na sygnał, potem strzelaj. Przegrany leci do tyłu, wygrany dostaje turbo.
- **3 bossowie:** Sędzia Popiołów, Ta, Która Śni pod Saloonem i Wielebny Bestia.
- **15 zdarzeń**, między innymi UFO, tornado, pociąg widmo, bizony, burza piaskowa i wyrwa do piekła.
- **Relikty ze skrzyń** wzmacniają gracza na stałe. Gospodarz może je wyłączyć w pokoju, tak samo jak walkę i bossów.

## Rozwijanie gry

Zwykły JavaScript, bez kompilacji. Aby uruchomić grę lokalnie, pobierz repozytorium i otwórz `index.html` (potrzebny jest internet, bo biblioteki ładują się z CDN).

| Plik | Co zawiera |
| --- | --- |
| `js/events.js` | zdarzenia; na górze pliku jest opis, jak dodać nowe |
| `js/bosses.js` | bossowie i nowsze zdarzenia |
| `js/combat.js` | broń, klasy, uniki, pojedynki, styl |
| `js/data.js` | jeźdźcy, skiny, czapki, efekty, klaksony i relikty |
| `js/gfx.js` | materiały, niebo i efekty graficzne |
| `js/horse.js` | wygląd koni, jeźdźców, czapek i efektów |
| `js/track.js` | mapy (`MAPS`) i dekoracje |
| `js/game.js` | fizyka, przedmioty, boty, przebieg wyścigu |
| `js/net.js` | połączenia między graczami (WebRTC przez PeerJS) |
| `js/ui.js`, `js/main.js` | menu, stajnia, kasyno, lobby, sterowanie |

**Test zdarzeń:** zaznacz w pokoju „Tryb testowy” i w trakcie wyścigu wciśnij T.

Po zmianach wyślij je na gałąź `main`. Strona gry zaktualizuje się sama po około minucie. Wszyscy gracze w pokoju muszą mieć tę samą wersję, więc po aktualizacji odświeżcie stronę.

Monety w grze zdobywa się tylko w wyścigach. Nie mają nic wspólnego z prawdziwymi pieniędzmi.

Biblioteki: [three.js](https://threejs.org) i [PeerJS](https://peerjs.com), obie na licencji MIT.
