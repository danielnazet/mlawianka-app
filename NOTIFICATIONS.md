# Powiadomienia push

Powiadomienia klubowe są wysyłane wyłącznie przez Edge Function
`send-notification`. Klient wysyła JWT użytkownika do funkcji i nie odczytuje
tokenów innych profili ani nie komunikuje się bezpośrednio z Expo.

## Autoryzacja i odbiorcy

Funkcja weryfikuje JWT, rolę w `profiles` i wskazane grupy. Administrator może
wysłać komunikat globalny albo do dowolnej grupy. Trener może wysłać komunikat
tylko do grup, w których `teams.coach_id` wskazuje na niego, albo do grupy
przypisanej w jego własnym profilu.

| Odbiorca | Komunikat globalny | Komunikat do grupy |
| --- | --- | --- |
| Zawodnik | Tak | Gdy `profiles.team_id` jest celem |
| Rodzic | Tak | Gdy grupa dziecka z `parent_children` jest celem |
| Trener | Tak | Tylko gdy jest trenerem wskazanej grupy |
| Administrator | Tak, oprócz autora | Brak automatycznej kopii |
| Kibic | Tak | Nie |

Funkcja pomija autora, wyłączone preferencje, nieprawidłowe tokeny i duplikaty
tokenów. Każdy profil jest kwalifikowany najwyżej raz.

## Preferencje i uprawnienia systemowe

Kolumna `push_notifications_enabled` domyślnie ma wartość `true`. Wyłączenie
preferencji usuwa `push_token`; ponowne włączenie żąda uprawnień systemowych i
ponownie zapisuje bieżący token. Gdy uprawnienie systemowe jest niedostępne,
token jest czyszczony. Przeglądarka nie otrzymuje tokenów push.

Zmiana tokenu i preferencji odbywa się wyłącznie przez
`set_my_push_notifications_enabled(enabled, token)`. Authenticated nie ma
uprawnienia do bezpośredniej aktualizacji `push_token` ani do jego odczytu.

## Wdrożenie

Z repozytorium po połączeniu projektu z Supabase CLI:

```bash
supabase db push
supabase functions deploy send-notification
```

Funkcja używa standardowych sekretów Supabase Edge Functions:
`SUPABASE_URL`, `SUPABASE_ANON_KEY` i `SUPABASE_SERVICE_ROLE_KEY`; nie trzeba
ich dodawać ręcznie. Opcjonalny dostęp Expo Enhanced Push Security można dodać:

```bash
supabase secrets set EXPO_ACCESS_TOKEN=...
```

Nie wykonuj `--no-verify-jwt`. Funkcja dodatkowo samodzielnie waliduje token JWT
i odrzuca wywołania bez poprawnego nagłówka `Authorization`.

Po wdrożeniu warto sprawdzić w logach funkcji odpowiedź zawierającą liczbę
`recipients`, `sent` i `failed`. Błąd zapisu powiadomień nie cofa zapisu
aktualności, ogłoszenia ani wydarzenia; klient loguje i pokazuje ostrzeżenie.
