# Plan până la v1.0

Început pe 24 decembrie 2026. Se bifează pe măsură ce se face.

## Ce înseamnă „gata” (v1.0)

1. **Corect**: niciun fapt publicat nu se contrazice; fiecare fișă își arată sursele.
2. **Legal**: fiecare imagine are autor și licență, sau e scoasă.
3. **Merge bine pe telefon, pe stradă**: publicul e vizitatorul, localnicul la plimbare, clasa de elevi.
4. **E găsit pe Google și știm câți îl folosesc.**

Tot ce nu servește direct unul din cele patru puncte vine după lansare.

## Faza 1 — Curățenie tehnică

- [x] Harta CARTO originală înapoi (cheie în `js/modules/basemap.js`) — **Vlad**: restricția de domeniu ionpeblog.ro în panoul CARTO
- [x] Fișierul de stare al deploy-ului (`.ftp-deploy-sync-state.json`) nu mai e public
- [x] AR.js fixat pe versiune cu SRI (era deja făcut; auditul era în urmă)
- [x] Pagina 3D pe telefon: butoanele nu mai acoperă modelul
- [x] Imaginile din catalogul 3D trimiteau la fișiere inexistente
- [x] Statistici GoatCounter: contul `vladionut`, scriptul servit local, rezultatele pe vladionut.goatcounter.com
- [x] Documentația adusă la zi (AUDIT-2026-08.md are starea din decembrie în capul fișierului)
- [x] Test pe telefon (iPhone 13, toate paginile): fără erori și fără depășiri pe lățime. Reparat: căutarea ordonată după relevanță, fișa pe tot ecranul (cronologia îi acoperea partea de jos), anii de pe cronologie tăiați de gradații, bulinele foto cu zonă de atingere de 28px

## Faza 2 — Încredere

- [x] Inventarul imaginilor: `Surse/audit-imagini.xlsx` (generat de `scripts/audit_images.py`)
- [x] Proveniența grupurilor: grupuri Facebook (895), coperți proprii (48), bandă desenată Gemini (37), Commons (8), necunoscute (48)
- [x] Recomandare automată per imagine, după vechime (opera anonimă: 70 de ani de la publicare)
- [ ] **Vlad**: decizia pentru cele 257 de fotografii recente din grupuri Facebook (cer voie / înlocuiesc / scot)
- [ ] **Vlad**: confirmarea anului pentru cele 389 de imagini nedatate (198 alb-negru, 191 color)
- [ ] Autorul și licența afișate sub fiecare imagine
- [x] Faptele cu risc mare verificate în surse (21): 13 corectate pe site, inclusiv trei ani de demolare fără sursă puși chiar în decembrie
- [ ] **Vlad**: cele 12 rămase, în `Surse/de-verificat-tiparit.md` (prima: placa Monumentului „13 Iunie 1916”)
- [x] Lista de fotografiat pentru imaginile recente: `Surse/de-fotografiat.md` (123 de obiective, pe cartiere)
- [x] Surse în fișe: 107 fișe noi au primit SURSE/SOURCES din corpusul `Surse/` (fiecare citat verificat automat în text); 17 fișe corectate unde sursa contrazicea textul. Acum 258 din 291 au surse
- [x] Cercetare pe web pentru cele 33 de fișe fără surse: 24 au primit surse (Lista Monumentelor Istorice oficială, Ministerul Mediului, presă, INP), 6 corectate. Acum 282 din 291 au surse
- [x] Postările lui Ion Casu (Facebook, oct. 2024 - dec. 2026, ~950 citite): 71 de fișe noi (362 în total), 59 de fișe existente corectate sau completate, pini rafinați pe clădire (47 mutați). De făcut: postările 2017-2024, fotografiile de arhivă din postări, verificările din `Surse/casu-de-verificat.md`
- [ ] 9 fișe tot fără surse (loc-15, 22, 26, 39, 44, 52, 61, 87, 213): de căutat în cărțile lui Tatu și Pohrib (2013) și Petre Otu, la Biblioteca V.A. Urechia
- [ ] **Vlad**: contradicțiile dintre surse, adăugate în `Surse/de-verificat-tiparit.md`
- [x] Catalogul 3D pus de acord cu datele din fișe (rămân Gara CFR și Hotel Bristol, în lista de verificat)

## Faza 3 — Completare

- [ ] Poze cu licență clară pentru 86 de locații fără imagine
- [ ] Ani pentru 38 de locații fără `year_built`
- [ ] Fișele prea scurte: loc-171, loc-157, loc-22, loc-27
- [ ] Sinagogile (22 în oraș, 2 pe hartă)
- [x] Engleză pentru `legende.json` și `treasure_hunts.json` (răspunsurile codate și imaginile-indiciu rămân în română, sunt nume de locuri)
- [ ] Articole de eveniment: CED 1856, portul franc 1837, sfârșitul Pieței Regale 1944, 1989, Smaranda Brăescu

## Faza 4 — Lansare

- [ ] **Vlad**: sitemap-ul trimis în Google Search Console și adăugat în robots.txt-ul WordPress
- [ ] **Vlad**: decizia pe domeniu (heritage-galati.ro sau rămâne ionpeblog.ro/galati_map)
- [ ] Promovare: școli, presa locală, coduri QR la clădiri, articol pe blog

## După lansare

Câte un model 3D pe rând (Sf. Gheorghe, Gara CFR, Bursa, Bristol, Sf. Sofia, Teatrul Papadopol), pagina Pieței Regale, optimizări de viteză.
