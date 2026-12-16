# Produkt i materiały biznesowe

Stan dokumentu: **2026-12-16**. Ceny aplikacji poniżej są rekomendowanym
modelem handlowym, a nie standardem rynkowym. Użytkownik musi je zatwierdzić
przed wysłaniem oferty. Cenniki dostawców i konkurencji należy przeglądać co
najmniej raz w roku oraz bezpośrednio przed podpisaniem umowy.

## Przekaz produktu

GKS Strzegowo ma własny kanał aktualności, profil klubowy, terminarz, obsługę
relacji rodzic–dziecko, komunikację, powiadomienia, sponsorów oraz ręczny rejestr
składek. Produkt porządkuje rozproszoną komunikację w systemie z rolami i RLS.

Pełne rozróżnienie funkcji gotowych i planowanych znajduje się w
[ROADMAP.md](./ROADMAP.md). Nie należy przedstawiać funkcji z planu jako części
gotowego produktu.

## Produkt zaimplementowany

### Dla gościa

- publiczny kanał aktualności;
- informacja „O akademii”.

Terminarz, sponsorzy, profile i komunikacja wymagają logowania.

### Dla zalogowanego użytkownika

- publiczna rejestracja konta rodzica;
- utworzenie profilu dziecka i relacji rodzic–dziecko;
- informacje i terminarz filtrowane według przypisanych grup;
- czat z administratorem i trenerami właściwych grup;
- globalne lub grupowe powiadomienia push i preferencje użytkownika;
- miesięczne przypomnienie o zaległości ze składek, bez publikowania danych
  rodziny innym odbiorcom.

### Dla trenera i administratora

- zarządzanie meczami i treningami we właściwym zakresie grup;
- zarządzanie trenerami, zespołami i relacjami rodzic–dziecko;
- komunikacja bezpośrednia, czat sztabu i panel administratora;
- zarządzanie aktualnościami i sponsorami;
- ręczny rejestr naliczeń, wpłat i zaległości.

Ręczny rejestr składek jest zaimplementowany i wchodzi w zakres bazowy.

## Proponowany scenariusz prezentacji

1. Otwórz aplikację jako gość i pokaż publiczne aktualności oraz „O akademii”.
2. Pokaż logowanie, rejestrację rodzica i utworzenie relacji z dzieckiem.
3. Przedstaw terminarz filtrowany według grup i dopuszczone kontakty.
4. Pokaż bezpieczny czat, licznik nieprzeczytanych i oznaczanie odczytu.
5. Pokaż panel trenera tylko w zakresie przypisanej grupy.
6. W panelu administratora pokaż zarządzanie danymi, rejestrem składek i
   powiadomieniami.
7. Na końcu rozdziel produkt gotowy od modułów objętych ofertą rozszerzenia.

Nie demonstruj Orlika, cyklicznych treningów, frekwencji, płatności BLIK,
eksportu CSV/Excel, archiwum członków ani automatycznego importu z Facebooka
jako funkcji gotowych.

## Rekomendowana wycena aplikacji

Poniższe kwoty są **do zatwierdzenia przez użytkownika przed ofertą**. Zostały
zaktualizowane z 990/390 zł z uwagi na obecny zakres: panel administratora,
ręczny rejestr składek i przypomnienia, bezpieczny czat oraz kierowane push.

| Pozycja | Rekomendowana cena netto | Zakres |
| --- | ---: | --- |
| Konfiguracja i wdrożenie | 1 490 zł jednorazowo | baza, konfiguracja, uruchomienie i przekazanie |
| Abonament | 490 zł / miesiąc przez 12 miesięcy | utrzymanie aplikacji, aktualizacje, 2 godz. wsparcia miesięcznie i uzgodniony limit infrastruktury |
| Płatność roczna | 4 900 zł / rok, z góry | równowartość 10 miesięcy; 2 miesiące bez opłaty |
| Wykup i przekazanie | 9 900 zł jednorazowo | wdrożenie i 12 miesięcy wsparcia |
| Wsparcie po wykupie | 1 900 zł / rok od 2. roku | zakres i warunki wymagają umowy |
| Prace custom / Time & Material | 180 zł / godz. | po zatwierdzeniu kosztorysu, naliczane w krokach 1 godz. |
| Płatności online | 2 490 zł jednorazowo + 150 zł / miesiąc | integracja i utrzymanie; prowizje PSP, KYC, chargebacki i spory poza ceną |
| Dodatkowy większy moduł | 1 500–3 500 zł po estymacji | zakres i odbiór zatwierdzane przed startem |

Preferowany model to **1 490 zł netto wdrożenia + 490 zł netto miesięcznie na
12 miesięcy** albo płatność roczna 4 900 zł netto. Drobne konfiguracje mieszczą
się w ramach 2 godzin wsparcia miesięcznie; większe zmiany są wyceniane osobno.

Wykup **nie oznacza automatycznego przeniesienia praw autorskich, kodu źródłowego,
dostępów ani infrastruktury**. Zakres IP, licencję lub cesję, formę przekazania
kodu i właściciela kont chmurowych należy wskazać w umowie. Nie należy
gwarantować stałego kosztu infrastruktury, zysku ani finansowania abonamentu
przez sponsora.

### Moduły proponowane

- Eksport składek do CSV/Excel: proponowany dodatek za **790 zł netto
  jednorazowo**; funkcja nie jest jeszcze wdrożona.
- Płatności online: planowany dodatek, nie bieżąca funkcja; operatora wybiera
  się po analizie KYC, webhooków, uzgodnień, zwrotów i chargebacków. Jeżeli
  dostarczany jest wyłącznie kod lub wsparcie, koszty operatora rozlicza klient
  bezpośrednio.
- Archiwum członków i inne nowe moduły: należy wycenić w modelu T&M po
  określeniu kryteriów akceptacji; bez sztucznie stałych cen roadmapy.

## Konkurencja

Porównanie ma charakter faktyczny, nie ranking jakości lub funkcji. Stan na
**2026-12-16**.

| Produkt | Model ceny | Fakt publiczny | Źródło |
| --- | --- | --- | --- |
| Rekomendowany abonament aplikacji | stały miesięcznie, niezależny od liczby graczy | 490 zł netto / miesiąc + 1 490 zł netto wdrożenia | rekomendacja w tym dokumencie, nie fakt rynkowy |
| SportBM | za zarejestrowanego zawodnika / miesiąc | 2,50 zł, minimum 25 zł; deklarowane maksimum 600 zł powyżej 250 zawodników; 1 miesiąc testowy | [oficjalny cennik SportBM](https://sportbm.com/pl/cennik/) |
| ProTrainUp | oferta indywidualna | brak publicznej aktualnej ceny; wymagana wycena dostawcy | [oficjalna strona ProTrainUp](https://protrainup.com/pl) |

W SportBM zakres 241–250 zawodników jest niejednoznaczny: `250 × 2,50 zł =
625 zł`, a cennik wskazuje maksimum 600 zł powyżej 250 zawodników. Przed
wysłaniem porównania cenowego do klienta trzeba potwierdzić tę granicę z
dostawcą.

## Infrastruktura i sklepy — planowanie kosztu

To założenia budżetowe, nie gwarancja wykorzystania darmowego planu ani margines.
Walutę, podatki, nadwyżki i zmiany cenników należy potwierdzić przy wycenie.
Stały abonament aplikacji powinien uwzględniać limit kosztu uzgodniony w umowie;
klient powinien być właścicielem i płatnikiem infrastruktury, a nadwyżki ponad
limit rozlicza się po zatwierdzeniu.

### Supabase

Oficjalne fakty, stan na **2026-12-16**:

| Plan | Limit i cena |
| --- | --- |
| Free | 0 USD, 50 tys. Auth MAU, 500 MB bazy, 1 GB Storage, 5 GB transferu, 500 tys. Edge Functions, 200 równoległych połączeń Realtime |
| Pro | od 25 USD / miesiąc, 100 tys. MAU, 8 GB dysku, 100 GB Storage, 250 GB transferu, 2 mln Edge Functions, 5 mln wiadomości Realtime, dzienne kopie z retencją 7 dni |

Źródła: [Supabase Pricing](https://supabase.com/pricing),
[Backups](https://supabase.com/docs/guides/platform/backups),
[Monthly Active Users](https://supabase.com/docs/guides/platform/manage-your-usage/monthly-active-users).

Jedna organizacja Pro z dwoma projektami Micro może kosztować około 35 USD
miesięcznie przed nadwyżkami. Backup Storage jest osobnym zagadnieniem; PITR na
7 dni kosztuje około 100 USD / miesiąc na projekt. Limity i ceny mogą ulec
zmianie, a Free nie jest gwarantowane dla każdego obciążenia.

### Expo

Oficjalne fakty, stan na **2026-12-16**:

| Plan | Limit i cena |
| --- | --- |
| SDK | bezpłatny |
| Free | 25 projektów, 15 buildów Android i 15 iOS, 1 000 Update MAU |
| Starter | 19 USD / miesiąc, 50 projektów, 45 USD kredytu na buildy, 3 000 Update MAU |
| Production | 199 USD / miesiąc, 100 projektów, 225 USD kredytu na buildy, 50 tys. Update MAU |

Po wykorzystaniu kredytu build Android medium/large kosztuje 1/2 USD, a iOS
medium/large 2/4 USD. Źródła:
[Expo Pricing](https://expo.dev/pricing) i
[Expo usage-based pricing](https://docs.expo.dev/billing/usage-based-pricing/).

### Apple i Google

Stan na **2026-12-16**: Apple Developer Program kosztuje **99 USD / rok**, a
rejestracja Google Play to **25 USD jednorazowo**.
Źródła: [Apple Developer Program](https://developer.apple.com/programs/) i
[Google Play Console](https://support.google.com/googleplay/android-developer/answer/6112435?hl=en).

Dla jednego klubu wstępnie należy więc porównać koszt Supabase Free lub Pro,
Expo Free lub Starter oraz opłaty Apple/Google. Budżet wymaga bufora na kurs FX,
nadwyżki, dodatkowe buildy, backupy i realne użycie.

## Operatorzy płatności

Fakty publiczne, stan na **2026-12-16**. Nie oznaczają prowizji 0% ani
automatycznej akceptacji umownej:

| Operator | Publiczna oferta |
| --- | --- |
| Tpay | od 1,59% + 0,39 zł w Starter; od 0,99% plus 99 zł / miesiąc w Business, przy spełnieniu warunków |
| Przelewy24 dla nowych klientów | 1,29% + 0,30 zł, bez abonamentu; aktywacja 59 zł z warunkami zwrotu |
| Autopay | brak publicznie zweryfikowanej ceny; strona zwracała 403, więc należy uzyskać ofertę od dostawcy |

Źródła: [Tpay](https://tpay.com/oferta) i
[Przelewy24](https://www.przelewy24.pl/bramka-platnicza).
Przed integracją należy potwierdzić aktualny cennik, KYC, rodzaje płatności,
zwroty, chargebacki i właściciela konta operatora.

## Sponsoring

Prezentacja sponsorów jest funkcją wdrożoną. Pakiety, wyłączność, ceny, okresy,
liczba miejsc i gwarancja emisji należą do oferty klubu lub osobnej negocjacji.
Sponsor może być potencjalnym źródłem finansowania, ale aplikacji za 0 zł nie
należy obiecywać bez podpisanego i zweryfikowanego finansowania.

## Klauzule do uzgodnienia

- Abonament obejmuje wyłącznie jawnie wymieniony zakres utrzymania.
- Limity planów infrastruktury, nadwyżki i odpowiedzialność za płatność są
  określone w umowie; ceny i dostępność planów mogą się zmieniać.
- Nowe moduły, integracje i dostosowania są wyceniane odrębnie.
- Poziom wsparcia, SLA i czas reakcji powinien być zdefiniowany w umowie.
- Klient i operator uzgadniają retencję danych, backupy, dostęp administracyjny,
  IP/kod i odpowiedzialność za treści.
- Dokument może być częścią prezentacji, ale nie zastępuje oferty prawnej,
  umowy, porównania podatkowego ani weryfikacji wymogów regulatorów.
