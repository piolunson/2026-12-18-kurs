# Kurs — przelicznik walut

Prosty, minimalistyczny przelicznik walut z aktualnymi kursami referencyjnymi Europejskiego Banku Centralnego.

## Działanie

1. Wpisz kwotę.
2. Wybierz walutę źródłową i docelową.
3. Wynik pojawia się od razu (z opóźnieniem debouncing).
4. Historia ostatnich przeliczeń zapisuje się w przeglądarce (localStorage).
5. Przy braku internetu używany jest ostatnio pobrany kurs (cache do 6 h).

## Funkcje

- ~30 popularnych walut
- Zamiana walut jednym kliknięciem
- Tryb jasny / ciemny (systemowy)
- Responsywny, dostępny z klawiatury
- Offline fallback z cache

## API

[Frankfurter](https://www.frankfurter.app/) — darmowe, bez klucza, CORS otwarty.  
Endpoint: `https://api.frankfurter.dev/v1/latest`

## Live

https://piolunson.github.io/2026-12-18-kurs/

## Licencja

MIT
