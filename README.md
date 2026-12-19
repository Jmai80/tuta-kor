# Tuta & Kör 🚗💨

Ett gulligt 3D-racingspel för små barn. Den stora skärmen (dator eller TV) visar banan
med kameran bakom bilen, och varje mobil eller iPad blir en ratt med en jättestor **TUTA!**-knapp.
Flera spelare får delad skärm.

- Tuta för att starta, 3-2-1-KÖR! Först till 3 varv, alla får en medalj i mål
- Bilen kör av sig själv, man lutar bara mobilen för att svänga
- Samla stjärnor, krocka mjukt med träd och kompisar, ingen kan förlora
- Upp till 4 spelare: Nyckelpigan, Grodan, Biet och Valen

## Spela

1. Öppna spelet på den stora skärmen: <https://jmai80.github.io/tuta-kor/>
2. Skanna QR-koden med mobilen (eller gå till `kontroll.html` och skriv koden).
3. Tryck **Kör!**, håll mobilen på tvären som en ratt och luta för att svänga.
   Kontrollen kommer ihåg hur du höll mobilen när du startade, så den slutar inte fungera
   om skärmen vänder sig. På iPhone blir det allra lugnast med rotationslåset påslaget.

Klicka en gång på den stora skärmen för att slå på ljudet.
Utan mobil kan man testa med **piltangenterna** och **mellanslag** (tuta).

## Så funkar det

Allt är vanliga statiska filer, så GitHub Pages räcker som server.
Mobilen och den stora skärmen pratar direkt med varandra via WebRTC
([PeerJS](https://peerjs.com/)). PeerJS gratis molntjänst används bara för att de ska hitta varandra.

| Fil | Vad |
|---|---|
| `index.html`, `spel.js` | Spelskärmen i 3D (Three.js): bana, djurbilar, stjärnor, varv, delad skärm, ljud |
| `kontroll.html`, `kontroll.js` | Kontrollen på mobilen: lutning, tuta, pilknappar som reserv |
| `lib/` | Three.js, PeerJS och QR-kodsgenerator (MIT-licens) |

## Köra lokalt

```sh
python3 -m http.server 8000
```

Öppna sedan <http://localhost:8000>. Lutningssensorn på iPhone kräver HTTPS,
så testa mobilen mot GitHub Pages-adressen.

## Idéer framåt

- Välja djur själv på mobilen
- Flygplan som flyger över molnen
- Fler banor (strand, snö, rymden)
- Ballonger och powerups
