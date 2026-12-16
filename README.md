# GKS Strzegowo — aplikacja klubowa

Mobilna aplikacja GKS Strzegowo oparta na Expo i Supabase. Łączy publiczną
część informacyjną z funkcjami dla rodziców, zawodników, trenerów i
administratorów. Aktualizacje produktu i stan planowanych prac są prowadzone
w [ROADMAP.md](./ROADMAP.md); konfigurację, wdrożenie i obsługę funkcji
serwerowych opisuje [DEPLOYMENT.md](./DEPLOYMENT.md), a materiał handlowy
znajduje się w [BUSINESS.md](./BUSINESS.md).

## Stos technologiczny

- Expo SDK 58 i Expo Router
- React 19, React Native 0.88 i TypeScript 6
- Supabase: PostgreSQL, Auth, Storage, Realtime, Edge Functions, RLS i Vault
- Jest oraz ESLint
- Node.js 26 (`package.json`)

## Aktualne funkcje

- publiczne aktualności klubu i informacja „O akademii”;
- rejestracja publiczna przeznaczona dla rodzica, atomowe utworzenie relacji
  rodzic–dziecko i zarządzanie profilem dziecka;
- role administratora, trenera, rodzica, zawodnika oraz historyczna rola kibica;
- drużyny, filtrowanie grup i terminarz treningów/meczów oparty na `starts_at`;
- uprawnienia trenerów i administratorów do zarządzania wydarzeniami;
- profile użytkowników, awatary i administracyjne zarządzanie klubem;
- czat bezpośredni i wspólny czat sztabu, Realtime, serwerowy licznik
  nieprzeczytanych wiadomości i trwałe oznaczanie odczytu;
- powiadomienia push kierowane globalnie lub do grup, z preferencjami
  użytkownika;
- ręczny rejestr składek oraz miesięczne naliczenia i zapłaty;
- automatyczne przypomnienia o zaległych składkach wysyłane 10. dnia miesiąca;
- prezentacja sponsorów oraz ich administracyjne zarządzanie;
- panel administratora do zarządzania trenerami, zespołami oraz relacjami
  rodzic–dziecko.

Planowanych i niezaimplementowanych modułów nie należy przedstawiać jako
gotowych. Ich aktualna lista znajduje się w [ROADMAP.md](./ROADMAP.md).

## Struktura repozytorium

```text
app/                     trasy i ekrany Expo Router
components/              współdzielone komponenty interfejsu
contexts/                stan autoryzacji i powiadomień
lib/                     klient Supabase i logika klienta
types/                   typy domenowe
supabase/migrations/     migracje bazy i polityki RLS
supabase/functions/      Edge Functions
```

## Konfiguracja lokalna

1. Zainstaluj Node.js 26 i zależności:

   ```bash
   npm install
   ```

2. Utwórz lokalny `.env` z nazwami zmiennych aplikacji Expo:

   ```dotenv
   EXPO_PUBLIC_SUPABASE_URL=
   EXPO_PUBLIC_SUPABASE_ANON_KEY=
   ```

   W repozytorium i dokumentacji nie zapisuj service-role key, tokenów Expo,
   sekretu crona ani innych danych poufnych. Zmienne `EXPO_PUBLIC_*` trafiają do
   aplikacji klienta i mogą być odczytane z jej paczki.

3. Uruchom aplikację:

   ```bash
   npm start
   ```

Szczegóły połączenia projektu Supabase, migracji, Vault i Edge Functions są
w [DEPLOYMENT.md](./DEPLOYMENT.md).

## Kontrola jakości

```bash
npx tsc --noEmit
npm run lint
npm test -- --runInBand --watchAll=false
```

`npm test` używa Jest. Wynik typechecku i lint należy określać na podstawie
faktycznie uruchomionych poleceń, nie historycznych notatek.

## Urządzenia i push

Expo Go nie zapewnia pełnego wsparcia dla aktualnej ścieżki powiadomień push na
urządzeniach mobilnych. Weryfikację powiadomień należy wykonywać w development
buildzie lub odpowiadającym mu buildzie EAS, także na iOS. Uprawnienia systemowe,
konfiguracja urządzenia i token Expo muszą być poprawne przed uznaniem push za
działający.

## Źródła techniczne

- [Migracje Supabase](./supabase/migrations/)
- [Edge Function `send-notification`](./supabase/functions/send-notification/)
- [Edge Function `payment-reminders`](./supabase/functions/payment-reminders/)
- [Konfiguracja EAS](./eas.json)
