# Roadmap aplikacji GKS Strzegowo

Stan jest definiowany przez bieżący kod, migracje i funkcje Supabase. Status
„plan” oznacza brak kompletnej implementacji produktowej, nawet jeśli w
repozytorium istnieje starszy projekt lub opis funkcji.

## Zrealizowane

| Obszar | Aktualny stan |
| --- | --- |
| Aktualności | Publiczny odczyt, wyróżnienia, reakcje, galerie i odnośniki wideo; administracja treścią. |
| Sponsorzy | Dane sponsorów i ich prezentacja w aplikacji, z zarządzaniem administracyjnym. |
| Rejestracja i relacje | Publicznie rejestruje się rodzic; profil dziecka i relacja `parent_children` są tworzone atomowo. |
| Profile i role | Działające role `admin`, `coach`, `parent`, `player`; historyczne konta `fan` pozostają obsługiwane jako kompatybilność. |
| Drużyny i terminarz | Filtrowanie według grup; treningi i mecze używają `starts_at`. Trener może działać wyłącznie w przydzielonym zakresie, a administrator w całym klubie. |
| Czat | Rozmowy bezpośrednie i sztab, Realtime, RLS, server-side `unread_count`, trwały `last_read_at` i paginacja historii. Kontakty wynikają z aktualnych relacji i ról. |
| Powiadomienia push | Bezpieczna Edge Function `send-notification`, komunikaty globalne lub grupowe, preferencje użytkownika i deduplikacja odbiorców. |
| Finanse — składki | Ręczny rejestr naliczeń i płatności dla członka; brak integracji operatora płatności. |
| Przypomnienia | 10. dnia miesiąca funkcja agreguje zaległości rodzica i wysyła idempotentny push, z kontrolowanym ponowieniem błędów. |
| Administracja | Zarządzanie trenerami, zespołami, relacjami rodzic–dziecko, profilami, wiadomościami, wydarzeniami i sponsorami. |
| Backend | Migracje SQL, RLS, Realtime, Storage i Edge Functions wdrażane przez Supabase CLI. |

## Kolejne kroki

| Obszar | Status | Kryterium przejścia do „zrealizowane” |
| --- | --- | --- |
| Ogloszenia i newsy | Plan | Ogloszenia nie potrzebne - wszystko w news wiec zakladka Ogloszenia do usuniecia. Co zrobic z Tabela? Moze tam zrobic poprostu wyniki lub tabele jak sa dostepne na PZPN |
| Treningi cykliczne | Plan | Pełny generator serii, edycja wyjątków, zasady kolizji i testy. |
| Frekwencja / obecności | Plan | Zapis obecności, uprawnienia, historia i raport dla trenera. |
| Płatności online / BLIK | Plan — płatny dodatek | Integracja operatora, webhooki, uzgadnianie płatności, historia i obsługa błędów. |
| Eksport składek CSV / Excel | Plan | Uzgodniony format, filtr okresu i zabezpieczenie danych osobowych. |
| Archiwum zawodników i członków | Plan | Archiwizacja bez utraty historii oraz zasady przywracania danych. |
| Multi-tenant dla akademii | Plan | Separacja danych, konfiguracja brandingowa i bezpieczny proces wdrożenia kolejnego klubu. |
| Szablony klubowe | Plan | Konfigurowalne barwy, nazwy, logo i treści bez kopii kodu. |
| Automatyczny import Facebooka | Plan | Działająca i obsługiwana integracja z potwierdzonymi zasadami autoryzacji; obecnie brak implementacji. |
| Powiadomienia o wydarzeniach | Plan | Reguły dla treningów/meczów, harmonogramy, preferencje i idempotencja dostarczeń. |
| Archiwizacja i eksport czatu | Do ustalenia | Wymagania retencji, uprawnienia, eksport i zgodność organizacyjna. |

## Zmiany poza zakresem

- Moduł rezerwacji Orlika został usunięty z bieżącego produktu i nie powinien
  występować w demo, ofercie ani instrukcji użytkownika.
- Cykliczne treningi, obecności, płatności online, eksport finansów i
  automatyczny import Facebooka nie są funkcjami gotowymi.
- Publiczna rejestracja nie oferuje już swobodnego wyboru roli zawodnik/kibic;
  przepływ publiczny jest przeznaczony dla rodzica.

Kierunek roadmapy może być aktualizowany po zatwierdzeniu zakresu, kosztu i
priorytetu. Każda nowa funkcja powinna zawierać migracje, RLS, obsługę błędów,
testy odpowiednie do zakresu i aktualizację dokumentacji.
