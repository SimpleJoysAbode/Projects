# Aniversări 1.9.0
Calendarul familiei și al prietenilor, cu interfață în limba română.
- Calendar lunar cu gesturi orizontale, vârsta la aniversare, filtre de categorie și ramură de familie (Daiana, Bogdan, comună, nespecificată).
- Interfață adaptată la ecran, contururi neutre, paginare în loc de derulare a listei; pe ecrane mici există vizualizări Calendar și Aniversări.
- Căutare și sortare după dată, nume și vârstă. După adăugare, calendarul revine la luna persoanei adăugate; la redeschidere, luna ultimei persoane active adăugate este preferată dacă există timestamp.
- Arhivă discretă din setări, opțiuni suplimentare la editare, data decesului opțională, calculul vârstei la deces. Persoanele arhivate sunt excluse din calendarul activ și exportul ICS; rămân în backup și stocarea comună.
- Sincronizare GitHub automată după salvare, la deschidere/revenirea online și periodic cât timp aplicația este vizibilă: aproximativ 3 secunde cu ETag disponibil, altfel 6 secunde sau mai mult dacă GitHub impune limite. Nu există garanție de sincronizare într-o secundă sau în fundal. Autorizarea inițială este necesară pe fiecare dispozitiv. Conflictul dintre modificări incompatibile solicită alegerea utilizatorului.
- Depozitul comun implicit: SimpleJoysAbode/scrabble-data, aniversari/birthdays.json. Trebuie să rămână privat; se recomandă un depozit separat pentru familie, cu token dedicat, acces minim. Nu există tokenuri în cod. Tokenurile memorate în browser nu sunt izolate față de alte aplicații de aceeași origine.
- Schema comună v3 citește v1 și v2, adaugă ramura familiei, statutul arhivat, data decesului și momentul adăugării. Actualizați toate dispozitivele înainte de a folosi noile câmpuri. Versiunile vechi refuză schema nouă în loc să o suprascrie.
- Backup JSON v3 cu import compatibil v1/v2/v3. Datele sunt locale și sincronizate doar după autorizare. Păstrați backupurile private.
- PWA cu fișiere JavaScript versionate și cache v1.9.0.
