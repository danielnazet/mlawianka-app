# Przypomnienia o składkach

Przypomnienia są produkowane wyłącznie po stronie Supabase. `pg_cron` uruchamia na 10. dniu miesiąca funkcję bazodanową, która przez `pg_net` wywołuje Edge Function `payment-reminders`. Funkcja Edge odczytuje dane rolą service-role, agreguje zaległe składki rodzica i wysyła jeden push przez Expo Push API.

## Harmonogram

- cron działa w UTC i uruchamia webhook co godzinę tylko 10. dnia miesiąca: `0 * 10 * *`;
- Edge Function obsługuje dokładnie godzinę `09:00` w strefie `Europe/Warsaw`, dzięki czemu harmonogram poprawnie uwzględnia czas letni i zimowy;
- o `10:00 Europe/Warsaw` dopuszczony jest tylko jeden retry rekordów `failed`; rekordy `pending` nie są ponownie wysyłane, co zapobiega duplikatom po niepewnym zakończeniu poprzedniego procesu;
- rekordy `sent` nigdy nie są ponownie wysyłane dla tego samego rodzica, miesiąca i typu przypomnienia.

Adresatem jest wyłącznie profil z rolą `parent`, powiązany przez `parent_children` z zawodnikiem mającym w bieżącym miesiącu naliczoną składkę większą od zapłaconej kwoty. Liczba dzieci i należność są agregowane na poziomie rodzica. Powiadomienie nie zawiera imion ani danych innych rodzin.

## Wdrożenie

1. Zastosuj migrację:

   ```sh
   supabase db push
   ```

2. Ustaw sekrety Edge Function. `PAYMENT_REMINDERS_CRON_SECRET` musi być kryptograficznie losowy i identyczny w Edge Function oraz Supabase Vault. `SUPABASE_SERVICE_ROLE_KEY` i `SUPABASE_URL` są dostarczane przez środowisko Edge Function.

   ```sh
   supabase secrets set PAYMENT_REMINDERS_CRON_SECRET=...
   ```

   `EXPO_ACCESS_TOKEN` nie jest wbudowany w repozytorium i jest opcjonalny. Ustaw go tylko, jeśli projekt Expo wymaga tokenu dostępowego do Expo Push Service:

   ```sh
   supabase secrets set EXPO_ACCESS_TOKEN=...
   ```

3. Wdróż funkcję bez bramki JWT, ponieważ wywołanie jest uwierzytelniane unikalnym tajnym nagłówkiem crona:

   ```sh
   supabase functions deploy payment-reminders --no-verify-jwt
   ```

4. Utwórz dwa sekrety Vault bez zapisywania ich wartości w repozytorium. URL ma wskazywać na `/functions/v1/payment-reminders`. Użyj identycznej wartości `PAYMENT_REMINDERS_CRON_SECRET`.

   ```sql
   select vault.create_secret(
     'https://<project-ref>.supabase.co/functions/v1/payment-reminders',
     'payment_reminders_function_url',
     'Publiczny URL Edge Function używany przez pg_cron'
   );

   select vault.create_secret(
     '<wygenerowany PAYMENT_REMINDERS_CRON_SECRET>',
     'payment_reminders_cron_secret',
     'Sekret uwierzytelniający webhook przypomnień'
   );
   ```

   Przy zmianie sekretu utwórz nową wartość o tej samej nazwie; funkcja bazodanowa wybiera najnowszy sekret.

5. Sprawdź zadanie cron:

   ```sql
   select jobid, jobname, schedule, command
   from cron.job
   where jobname = 'payment-reminders-hourly';
   ```

6. Sprawdź stan zabezpieczenia i dostarczeń:

   ```sql
   select relrowsecurity
   from pg_class
   where oid = 'public.payment_reminder_deliveries'::regclass;

   select parent_id, period_month, reminder_type, status, attempt_count,
          attempted_at, sent_at, error
   from public.payment_reminder_deliveries
   order by created_at desc
   limit 20;
   ```

   Tabela nie jest dostępna dla `anon` ani `authenticated`; odczyt diagnostyczny wykonuje administrator SQL.

## Ręczne sprawdzenie

Wywołanie funkcji bazodanowej poza 10. dniem lub poza godziną 09:00/10:00 powoduje tylko bezpieczną odpowiedź `outside_schedule` z Edge Function. SQL zwraca identyfikator asynchronicznego żądania `pg_net`; wynik obsługi sprawdź w logach Edge Function. Na potrzeby diagnostyki 10. dnia:

```sql
select public.invoke_payment_reminder_webhook();
```

Idempotencja jest egzekwowana unikalnym kluczem `(parent_id, period_month, reminder_type)`, atomową funkcją claim i maksymalnie jednym retryn. Brak tokenu Expo, token inny niż Expo albo pełna opłata kończy się bez wysyłki. Ticket Expo musi mieć status `ok`, aby rekord przeszedł do `sent`; błąd HTTP, ticket `error` albo brak ticketu zapisuje `failed`.

Nie uruchamiaj `curl` z wartościami sekretów na udostępnianych logach. Nie umieszczaj klucza service-role ani tokenu Expo w aplikacji Expo, plikach `.env` klienta albo zmiennych anon.
