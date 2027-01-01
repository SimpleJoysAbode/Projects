# Aniversări 2.0.0
Calendarul familiei și al prietenilor, cu interfață în limba română.
- Calendar lunar cu gesturi orizontale, vârsta la aniversare, filtre de categorie și ramură de familie (Daiana, Bogdan, comună, nespecificată). Filtrul ramurii este accesibil direct lângă categorii.
- Interfață fixă pe ecran, contururi neutre, listă cu scroll vertical fără paginare. Pe tabletă în portrait, calendarul și lista ocupă lățimea disponibilă, unul sub celălalt. Pe telefon, vizualizări Calendar și Aniversări. Numele complete sunt afișate în lista derulabilă; calendarul folosește numele complet când spațiul permite, altfel prenumele. Apăsați ziua sau numărul aniversărilor pentru lista completă.
- Dropdown-uri în stilul aplicației, cu opțiuni accesibile tactil și prin tastatură; fallback la selectarea nativă pe browsere incompatibile.
- Căutare și sortare după dată, nume și vârstă. După adăugare/editare, luna, selecția, filtrele, sortarea și poziția listei se păstrează; la deschidere se preferă luna ultimei persoane adăugate.
- Arhivă discretă din setări, data decesului opțională, calculul vârstei la deces. Persoanele arhivate sunt excluse din calendarul activ și exportul ICS; rămân în backup și stocarea comună.
- Sincronizare GitHub automată după salvare, la deschidere/revenirea online și periodic cât timp aplicația este vizibilă: aproximativ 3 secunde cu ETag disponibil, altfel 6 secunde sau mai mult dacă GitHub impune limite. Modificările independente se combină inclusiv la aceeași persoană, fără a separa câmpurile dependente. Conflictele incompatibile necesită alegerea utilizatorului.
- Depozitul comun implicit: SimpleJoysAbode/scrabble-data, aniversari/birthdays.json. Trebuie să rămână privat; se recomandă un depozit separat pentru familie, cu token dedicat, acces minim. Nu există tokenuri în cod. Tokenurile memorate în browser nu sunt izolate față de alte aplicații de aceeași origine.
- Schema comună v3 și backup JSON v3 rămân compatibile; datele nu sunt migrate la alt depozit. Autorizarea inițială este necesară pe fiecare dispozitiv.
- PWA cu fișiere JavaScript versionate și cache v2.0.0.
