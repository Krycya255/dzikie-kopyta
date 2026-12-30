# Dzikie Kopyta 🐴

Low-poly wyścigi koni na Dzikim Zachodzie, do 8 graczy, z chaotycznymi zdarzeniami.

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
| Spacja | skok; przytrzymana w zakręcie: drift, po puszczeniu turbo |
| E / Enter | użyj przedmiotu |
| H | klakson |
| Q | spójrz za siebie |
| M / Esc | dźwięk / pauza |

Działa też pad. Gaz wciśnięty tuż przed „GO!” daje lepszy start.

## Zdarzenia

UFO, meteoryty, koniobandyci, tornado, trzęsienie ziemi, potop piwny, dziki i wyrwa do piekła (skrót z ryzykiem). W pokoju ustawisz, jak często się pojawiają.

## Rozwijanie gry

Zwykły JavaScript, bez kompilacji. Aby uruchomić grę lokalnie, pobierz repozytorium i otwórz `index.html` (potrzebny jest internet, bo biblioteki ładują się z CDN).

| Plik | Co zawiera |
| --- | --- |
| `js/events.js` | zdarzenia; na górze pliku jest opis, jak dodać nowe |
| `js/data.js` | lista skinów, czapek, efektów i klaksonów |
| `js/horse.js` | wygląd koni, czapek i efektów |
| `js/track.js` | mapy (`MAPS`) i dekoracje |
| `js/game.js` | fizyka, przedmioty, boty, przebieg wyścigu |
| `js/net.js` | połączenia między graczami (WebRTC przez PeerJS) |
| `js/ui.js`, `js/main.js` | menu, stajnia, kasyno, lobby, sterowanie |

**Test zdarzeń:** zaznacz w pokoju „Tryb testowy” i w trakcie wyścigu wciskaj klawisze 1-8.

Po zmianach wyślij je na gałąź `main`. Strona gry zaktualizuje się sama po około minucie. Wszyscy gracze w pokoju muszą mieć tę samą wersję, więc po aktualizacji odświeżcie stronę.

Monety w grze zdobywa się tylko w wyścigach. Nie mają nic wspólnego z prawdziwymi pieniędzmi.

Biblioteki: [three.js](https://threejs.org) i [PeerJS](https://peerjs.com), obie na licencji MIT.
