# Wdrożenie i konfiguracja

Ten dokument łączy instrukcje dla bazy, czatu i powiadomień. Nie umieszcza
wartości sekretów ani danych konkretnego projektu produkcyjnego.

## 1. Zmienne i sekrety

Klient Expo używa wyłącznie:

- `EXPO_PUBLIC_SUPABASE_URL`
- `EXPO_PUBLIC_SUPABASE_ANON_KEY`

Zmienne `EXPO_PUBLIC_*` są publiczne w paczce aplikacji. Nie wolno umieszczać w
nich service-role key, tokenów dostępowych ani haseł.

Sekrety serwerowe używane przez backend:

- `PAYMENT_REMINDERS_CRON_SECRET` — wspólny sekret funkcji i Vault;
- `EXPO_ACCESS_TOKEN` — opcjonalny token Expo dla Enhanced Push Security;
- standardowe zmienne Supabase Edge Functions: `SUPABASE_URL`,
  `SUPABASE_ANON_KEY` i `SUPABASE_SERVICE_ROLE_KEY`, dostarczane przez platformę.

Przed wdrożeniem należy połączyć lokalny projekt z właściwym projektem Supabase.
Wartości projektu, adresy i identyfikatory nie są częścią tej dokumentacji.

## 2. Uruchomienie lokalne

```bash
npm install
npm start
```

Kontrole dokumentowane dla repozytorium:

```bash
npx tsc --noEmit
npm run lint
npm test -- --runInBand --watchAll=false
```

Stan wyników należy zawsze podawać z ostatniego rzeczywistego uruchomienia.

## 3. Baza danych

Po powiązaniu projektu z Supabase CLI zastosuj wszystkie migracje:

```bash
npx supabase db push --remote
```

Migracje są źródłem prawdy dla schematu, RLS, funkcji PostgreSQL i powiązań.
Zapoznaj się z katalogiem [supabase/migrations](./supabase/migrations/) przed
wdrożeniem. Nie uruchamiaj ręcznych zmian schematu poza repozytorium bez
odzwierciedlenia ich w kolejnej migracji.

## 4. Edge Functions

### Powiadomienia ogólne

```bash
npx supabase functions deploy send-notification
```

Nie używaj przełącznika `--no-verify-jwt`. Funkcja korzysta ze standardowego JWT:
klient przekazuje `Authorization`, a funkcja weryfikuje użytkownika, jego rolę i
przydział do wskazanych grup.

- administrator może wysłać komunikat globalny lub do dowolnej grupy;
- trener tylko do przypisanych grup;
- rodzic jest odbiorcą globalnym albo przez grupy dzieci z
  `parent_children`;
- funkcja pomija autora, wyłączone preferencje, nieprawidłowe i powielone tokeny;
- klient nie odczytuje tokenów innych profili i nie wywołuje Expo bezpośrednio.

Opcjonalny token dostępu Expo ustaw przez menedżer sekretów Supabase, bez
utrwalania wartości w repozytorium:

```bash
npx supabase secrets set EXPO_ACCESS_TOKEN
```

Po wdrożeniu sprawdzaj logi funkcji oraz pola `recipients`, `sent` i `failed`.
Błąd wysyłki powiadomienia nie cofa poprawnego zapisu aktualności, ogłoszenia lub
wydarzenia; klient raportuje ostrzeżenie.

### Przypomnienia o składkach

Najpierw ustaw krytograficznie losowy sekret w środowisku Edge Function:

```bash
npx supabase secrets set PAYMENT_REMINDERS_CRON_SECRET
```

Następnie wdróż funkcję bez bramki JWT, ponieważ webhook jest uwierzytelniany
dedykowanym sekretem w nagłówku:

```bash
npx supabase functions deploy payment-reminders --no-verify-jwt
```

W Supabase Vault muszą istnieć dwa wpisy:

1. `payment_reminders_function_url` z adresem
   `/functions/v1/payment-reminders`;
2. `payment_reminders_cron_secret` z tą samą wartością co
   `PAYMENT_REMINDERS_CRON_SECRET`.

Twórz i rotuj wartości przez administracyjne narzędzia Supabase. Nie zapisuj ich
wartości w SQL z repozytorium, `.env`, logach ani dokumentacji. Przy rotacji
funkcja bazodanowa wybiera najnowszy sekret o tej samej nazwie.

`pg_cron` wywołuje funkcję co godzinę 10. dnia miesiąca. Edge Function obsługuje
dokładnie `09:00` w strefie `Europe/Warsaw`, niezależnie od czasu letniego i
zimowego. O `10:00 Europe/Warsaw` dopuszczone jest tylko jedno ponowienie
rekordów `failed`; rekordy `pending` i `sent` nie są ponownie wysyłane.

Unikalny klucz `(parent_id, period_month, reminder_type)`, atomowe pobranie
zadania i ograniczony retry zapewniają idempotencję. Funkcja agreguje zaległości
na poziomie rodzica i nie umieszcza w wiadomości imion dzieci ani danych innych
rodzin. Wywołanie poza godziną lub bez zaległości kończy się bezpiecznie bez
wysyłki.

## 5. Czat i licznik nieprzeczytanych

- `chat_conversations` przechowuje rozmowy bezpośrednie i czat sztabu;
- `chat_members` przechowuje członkostwo i `last_read_at`;
- `chat_messages` jest chronologiczne i chronione przez RLS;
- `list_chat_inbox` zwraca dozwolone rozmowy oraz serwerowy `unread_count`;
- `mark_chat_read(conversation_id)` aktualizuje wyłącznie odczyt bieżącego
  użytkownika.

Relacje czatu są sprawdzane ponownie przez `get_or_create_direct_chat` i RLS.
Rodzic rozmawia z administratorem oraz trenerami grup swoich dzieci, trener z
rodzicami i samodzielnymi zawodnikami swoich grup, a administrator z
dozwolonymi profilami kont. Profile dzieci wyłączone z listy kontaktów nie
uzyskują samodzielnego dostępu do czatu.

Migracja istniejącej historii oznacza stare wiadomości jako przeczytane. Nowy
odbiór i wysyłka są aktualizowane przez Realtime, a otwarta rozmowa pobiera
najnowsze 50 wiadomości z możliwością dociągania starszych.

## 6. iOS, Android i Expo

- sprawdzaj konfigurację `expo-notifications` oraz identyfikatory aplikacji przed
  buildem;
- Expo Go nie daje pełnej weryfikacji push; użyj development buildu/EAS;
- na iOS przetestuj zgodę systemową, certyfikaty i rzeczywiste dostarczenie
  powiadomienia na fizycznym urządzeniu;
- po wyłączeniu preferencji token jest czyszczony; ponowne włączenie żąda
  uprawnienia i zapisuje bieżący token;
- przeglądarka nie otrzymuje tokenu push.
