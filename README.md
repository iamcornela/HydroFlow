# HydroFlow 💧 — Monitor Nawodnienia (PWA)

**HydroFlow** to nowoczesna, w pełni responsywna aplikacja mobilna zrealizowana jako **Progressive Web App (PWA)**, służąca do precyzyjnego monitorowania dziennego spożycia wody i innych napojów. Aplikacja została w całości spolszczona i zoptymalizowana do działania w 100% offline, oferując natywne wrażenia z użytkowania na systemach Android, iOS oraz systemach desktopowych bezpośrednio po zainstalowaniu na ekranie głównym.

Aplikacja jest osadzona w fotorealistycznym szablonie smartfona, co pozwala na wygodną, dynamiczną interakcję bezpośrednio w przeglądarce internetowej.

---

## 🌟 Główne Funkcje Aplikacji

### 1. 🧮 Inteligentny Kalkulator Nawodnienia (Onboarding)
Na podstawie parametrów użytkownika aplikacja wylicza spersonalizowany, dzienny cel spożycia wody według naukowego wzoru:
$$\text{Cel (ml)} = \text{Waga (kg)} \times 33 \times (\text{Wiek} > 55 ? 0.9 : 1.0) \times \text{Mnożnik Aktywności}$$
- **Poziomy aktywności fizycznej:**
  - Siedzący (mnożnik $1.0$)
  - Niska aktywność (mnożnik $1.1$)
  - Umiarkowana aktywność (mnożnik $1.25$)
  - Wysoka aktywność (mnożnik $1.4$)
- Dynamiczny podgląd celu w mililitrach aktualizuje się w czasie rzeczywistym podczas wypełniania formularza.

### 2. 📊 Moduł Postępu z Ikoną Człowieka & Licznikiem Litrowym
- **Circular Progress Indicator:** Duży okrąg postępu (SVG), który płynnie napełnia się błękitno-granatowym gradientem w miarę rejestrowania napojów.
- **Wizualna Sylwetka:** Wewnątrz okręgu wyrenderowano wektorową ikonę człowieka, bezpośrednio pod którą wyświetla się aktualny procent zrealizowanego celu (np. `72%`).
- **Licznik Objętości w Litrach (L):** Czytelny wskaźnik pokazujący aktualne spożycie i cel, np. **1,8L** / 2,5L (pogrubiona wypita woda, mniejsza i szara czcionka dla celu).
- **Dynamiczny Tekst Motywacyjny:** Komunikat na dole panelu automatycznie przelicza pozostałą do wypicia wodę (np. *„Świetnie Ci idzie! Zostało tylko 0,7L na dziś”*) i motywuje do regularnego picia.

### 3. 🔥 Odznaka Serii Dni (Streak Fire Badge)
- W prawym górnym rogu panelu postępu unosi się estetyczna, pomarańczowa odznaka ognia prezentująca liczbę kolejnych dni z rzędu z osiągniętym 100% celem nawodnienia (np. `3 DNI`, `1 DZIEŃ`, `0 DNI`).

### 4. ☕ Współczynnik Wydajności Napojów (Hydration Efficiency)
Aplikacja uwzględnia, że nie każdy płyn nawadnia w stopniu identycznym jak czysta woda:
- **Woda 💧 / Sok 🥤 / Inne 🍹:** $100\%$ efektywności (współczynnik $1.0$).
- **Kawa ☕ / Herbata 🍵:** $80\%$ efektywności (współczynnik $0.8$). Przykładowo, dodanie 300 ml kawy zwiększy sumę dzisiejszych napojów w historii o 300 ml, ale do rzeczywistego celu nawodnienia dopisze 240 ml.

### 5. ⏰ Inteligentny Harmonogram Przypomnień & Dźwięk Kropli Wody
- Możliwość włączenia powiadomień cyklicznych z wyborem częstotliwości (co 30 min / 1 godz. / 1.5 godz. / 2 godz. lub własny interwał w minutach).
- Selektor przedziału godzinowego (np. przypominaj tylko między `08:00` a `22:00`).
- **Dwusilnikowy mechanizm alertów:** wykorzystuje systemowe **Web Notifications API** oraz dynamicznie wysuwający się z góry ekranu wewnątrzaplikacyjny toast.
- **Syntezator Audio (Web Audio API):** Aplikacja syntetyzuje w 100% offline czysty i naturalny dźwięk wpadającej kropli wody (water droplet splash chime) bezpośrednio z kodu JS. Działa to bez pobierania jakichkolwiek zewnętrznych plików audio!

### 6. 📝 Chronologiczny Dziennik Napojów
- Oś czasu (timeline) rejestrująca każdy napój z dokładną godziną, rodzajem oraz pojemnością.
- Elementy posiadają **płynną animację wysunięcia w prawo (slide-out)** podczas usuwania ikony kosza.

### 7. 📈 Wykres Tygodniowy (Stats)
- Dedykowany, czysty wykres słupkowy HTML/CSS pokazujący nawodnienie z ostatnich 7 dni.
- Słupki poniżej celu są jasne z obwódką (`below-goal`), a słupki ze zrealizowanym celem — wypełnione głębokim błękitem (`reached-goal`). Najechanie na słupek wyzwala dymek podglądu (tooltip).

---

## 📶 Zgodność z PWA & Działanie Offline

HydroFlow jest w pełni przygotowana do wdrożenia jako Progressive Web App:
- **`manifest.json`:** Deklaruje właściwości ikony, kolory startowe oraz tryb `standalone` (samodzielne okno bez pasków przeglądarki).
- **`sw.js` (Service Worker):** Automatycznie instaluje Cache API i zapisuje kluczowe pliki projektu na dysku lokalnym urządzenia. Aplikacja uruchamia się błyskawicznie w podróży, w samolocie lub w miejscach bez dostępu do sieci.
- **Midnight Auto-Reset:** Co 15 sekund skrypt sprawdza datę systemową. Jeśli nastąpi przejście przez północ, aplikacja automatycznie zapisuje wczorajsze wyniki do historii 7-dniowej, aktualizuje serie (streak) i zeruje dzisiejszy dziennik napojów.

---

## 💻 Jak Uruchomić Aplikację Lokalnie?

Z uwagi na zabezpieczenia przeglądarek, skrypty Service Worker (odpowiedzialne za tryb offline i instalację PWA) wymagają serwowania przez protokół **HTTP/HTTPS**. 

Najwygodniejszym sposobem uruchomienia na systemie Windows jest użycie wbudowanego serwera PowerShell, który nie wymaga instalacji żadnego oprogramowania zewnętrznego (Node.js, Python itp.).

### Sposób 1: Uruchomienie przez PowerShell (Brak Zależności)
1. Otwórz konsolę PowerShell w folderze projektu.
2. Uruchom serwer komendą (z obejściem lokalnych polityk zabezpieczeń skryptów):
   ```powershell
   powershell -ExecutionPolicy Bypass -File server.ps1
   ```
3. Otwórz przeglądarkę pod adresem:
   👉 **[http://localhost:8080](http://localhost:8080)**

### Sposób 2: Uruchomienie przez Python
Jeśli posiadasz zainstalowanego Pythona, w folderze projektu uruchom:
```bash
python -m http.server 8080
```

### Sposób 3: Uruchomienie przez Node.js (npm/npx)
Jeśli posiadasz zainstalowane Node.js, w folderze projektu uruchom:
```bash
npx http-server -p 8080
```
